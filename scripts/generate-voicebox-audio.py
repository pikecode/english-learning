"""Stage English assets with the existing Voicebox Kokoro backend. Never publishes by itself."""
import argparse,asyncio,concurrent.futures,hashlib,json,os,pathlib,subprocess,sys,time,multiprocessing
ROOT=pathlib.Path(__file__).resolve().parents[1]
def digest(data):return hashlib.sha256(data).hexdigest()
def packed(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'))
def fingerprint(text,recipe):return digest(packed([2,text,recipe['generator'],recipe['engine'],recipe['voice'],recipe['speed'],recipe['modelRevision'],recipe['backendFingerprint'],recipe['sampleRate'],recipe['encoding'],recipe['normalize']]).encode())
def init_worker(source,threads):
 global engine,loop,np,sf,normalize
 os.environ['HF_HUB_OFFLINE']='1';os.environ['OMP_NUM_THREADS']=str(threads)
 sys.path.insert(0,source)
 import torch,numpy,soundfile
 torch.set_num_threads(threads)
 from backend.backends.kokoro_backend import KokoroTTSBackend
 from backend.utils.audio import normalize_audio
 np=numpy;sf=soundfile;normalize=normalize_audio;engine=KokoroTTSBackend();loop=asyncio.new_event_loop();loop.run_until_complete(engine.load_model())
def generate(task):
 text,recipe=task;fp=fingerprint(text,recipe);cache=ROOT/'tmp/voicebox-batch/cache';cache.mkdir(exist_ok=True);audio,rate=loop.run_until_complete(engine.generate(text,{'preset_voice_id':recipe['voice']},language='en',seed=42));audio=np.asarray(audio,dtype=np.float32).reshape(-1)
 seconds=len(audio)/rate
 if not np.isfinite(audio).all() or seconds<.12 or seconds>max(6,len(text.split())*1.2+4) or float(np.sqrt(np.mean(audio**2)))<1e-5:raise ValueError('Invalid/silent/runaway audio: '+text)
 audio=normalize(audio);wav=cache/(str(os.getpid())+'.wav');pending=cache/(fp+'.pending.m4a');output=cache/(fp+'.m4a');sf.write(wav,audio,rate,subtype='PCM_16')
 subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-i',str(wav),'-map_metadata','-1','-ac','1','-ar','44100','-c:a','aac','-b:a','96000',str(pending)],check=True,capture_output=True);pending.replace(output)
 return {'fingerprint':fp,'text':text,'digest':digest(output.read_bytes()),'seconds':seconds,'sourceSampleRate':rate,'cacheFile':str(output.relative_to(ROOT))}
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--voicebox-root',default=os.environ.get('VOICEBOX_SOURCE_DIR',str(pathlib.Path.home()/'work/peak/voicebox')));parser.add_argument('--workers',type=int,default=2);parser.add_argument('--threads',type=int,default=2);parser.add_argument('--limit',type=int);args=parser.parse_args()
 source=pathlib.Path(args.voicebox_root);catalog=json.loads((ROOT/'tmp/voicebox-batch/catalog.json').read_text());cache=pathlib.Path.home()/'.cache/huggingface/hub/models--hexgrad--Kokoro-82M';revision=(cache/'refs/main').read_text().strip();backend=digest((source/'backend/backends/kokoro_backend.py').read_bytes()+(source/'backend/utils/audio.py').read_bytes());recipe={'generator':'voicebox','engine':'kokoro','voice':'af_heart','speed':1,'modelRevision':revision,'backendFingerprint':backend,'sampleRate':44100,'encoding':'aac-96000','normalize':True}
 stage=ROOT/'tmp/voicebox-batch';(stage/'recipe.json').write_text(json.dumps(recipe,indent=2));items=list(dict.fromkeys(j['text'] for j in catalog['jobs']));items=items[:args.limit] if args.limit else items;index={};journal=stage/'generated.jsonl'
 if journal.exists():
  for line in journal.read_text().splitlines():
   try:
    x=json.loads(line);p=ROOT/x['cacheFile']
    if x['fingerprint']==fingerprint(x['text'],recipe) and p.exists() and digest(p.read_bytes())==x['digest']:index[x['fingerprint']]=x
   except (ValueError,KeyError,OSError):pass
 pending=[text for text in items if fingerprint(text,recipe) not in index];started=time.monotonic();done=len(items)-len(pending);failed=[]
 def status():
  (stage/'status.json').write_text(json.dumps({'status':'generating' if pending else 'complete','voice':'af_heart','totalUnique':len(items),'completed':done,'failed':failed,'elapsedSeconds':round(time.monotonic()-started,1),'recipe':recipe},ensure_ascii=False,indent=2))
 status();print('Unique texts',len(items),'cached',done,'pending',len(pending),flush=True)
 with journal.open('a') as output,concurrent.futures.ProcessPoolExecutor(max_workers=args.workers,initializer=init_worker,initargs=(str(source),args.threads),mp_context=multiprocessing.get_context('spawn')) as executor:
  futures={executor.submit(generate,(text,recipe)):text for text in pending}
  for future in concurrent.futures.as_completed(futures):
   try:x=future.result();output.write(packed(x)+'\n');output.flush();done+=1
   except Exception as e:failed.append({'text':futures[future],'error':str(e)})
   if (done%25==0) or failed:status();print('Completed',done,'/',len(items),'failed',len(failed),'seconds',round(time.monotonic()-started),flush=True)
 status();summary=json.loads((stage/'status.json').read_text());summary['status']='failed' if failed else 'complete';(stage/'status.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2));print('Finished',done,'/',len(items),'in',round(time.monotonic()-started,1),'seconds',flush=True)
 if failed:sys.exit(1)
if __name__=='__main__':main()
