"use client";
import { useRef } from "react";
export default function VoicePreviewAudio({src,label}:{src:string;label:string}) {
  const player=useRef<HTMLAudioElement>(null);
  return <audio ref={player} src={src} controls preload="none" aria-label={label} onPlay={()=>{
    const current=player.current;
    current?.closest("[data-voice-comparison]")?.querySelectorAll("audio").forEach(audio=>{if(audio!==current)audio.pause();});
  }} />;
}
