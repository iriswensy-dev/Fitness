"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// Web Speech API 在 TypeScript 的 DOM 类型里还没有，这里只声明用到的部分。
type SpeechRecognitionResultLike = { isFinal: boolean; 0: { transcript: string } };
type SpeechRecognitionEventLike = { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> };
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const noopSubscribe = () => () => {};

function getCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERROR_TEXT: Record<string, string> = {
  "not-allowed": "没有麦克风权限，请在浏览器设置里允许",
  "service-not-allowed": "这个浏览器暂时不能用语音识别，请用输入法的语音输入",
  network: "语音识别连不上网络，请用输入法的语音输入",
  "no-speech": "没有听到声音，再试一次",
};

/**
 * 浏览器语音识别（中文）。onText 收到的是本次说话累计的最终文字。
 * 不支持的浏览器 supported 为 false，界面提示用输入法自带的语音输入。
 */
export function useSpeechRecognition(onText: (text: string) => void) {
  // 服务端渲染时视为不支持，浏览器端再检测，避免水合不一致。
  const supported = useSyncExternalStore(noopSubscribe, () => getCtor() !== null, () => false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string>();
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) return;
    setError(undefined);
    const rec = new Ctor();
    rec.lang = "zh-CN";
    rec.continuous = true;
    rec.interimResults = true;
    let finalText = "";
    rec.onresult = (e) => {
      let interimText = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interimText += r[0].transcript;
      }
      setInterim(interimText);
      if (finalText) {
        onTextRef.current(finalText);
        finalText = "";
      }
    };
    rec.onerror = (e) => setError(ERROR_TEXT[e.error] ?? "语音识别出错了，请重试或用输入法的语音输入");
    rec.onend = () => {
      setListening(false);
      setInterim("");
    };
    recRef.current = rec;
    rec.start();
    setListening(true);
  }, []);

  const stop = useCallback(() => recRef.current?.stop(), []);

  useEffect(() => () => recRef.current?.stop(), []);

  return { supported, listening, interim, error, start, stop };
}
