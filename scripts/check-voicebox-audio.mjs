import {fileURLToPath} from 'node:url';import {checkVoiceboxAudio} from './lib/voicebox-audio-audit.mjs';await checkVoiceboxAudio(fileURLToPath(new URL('../',import.meta.url)));
