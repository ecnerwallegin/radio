"use client"

import { useEffect, useRef } from 'react'

export default function Visualizer({ audio }: { audio: HTMLAudioElement | null }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const dataRef = useRef<Uint8Array | null>(null)

  useEffect(() => {
    if (!audio || !canvasRef.current) return
    let ctx: AudioContext | null = null
    try {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
    } catch (e) {
      return
    }
    const source = ctx.createMediaElementSource(audio)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
  const bufferLength = analyser.frequencyBinCount
  const dataArray: Uint8Array = new Uint8Array(bufferLength)
    source.connect(analyser)
    analyser.connect(ctx.destination)

    analyserRef.current = analyser
    dataRef.current = dataArray

    const canvas = canvasRef.current
    const c = canvas.getContext('2d')!

    const render = () => {
      const width = canvas.width
      const height = canvas.height
      c.clearRect(0, 0, width, height)
  if (!analyserRef.current || !dataRef.current) return
  analyserRef.current.getByteFrequencyData(dataRef.current as unknown as Uint8Array<ArrayBuffer>)
      const barWidth = (width / bufferLength) * 1.8
      let x = 0
      for (let i = 0; i < bufferLength; i++) {
        const v = dataRef.current[i] / 255
        const barHeight = v * height
        c.fillStyle = '#06b6d4'
        c.fillRect(x, height - barHeight, barWidth, barHeight)
        x += barWidth + 1
      }
      rafRef.current = requestAnimationFrame(render)
    }
    rafRef.current = requestAnimationFrame(render)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      try { source.disconnect(); analyser.disconnect(); ctx && ctx.close() } catch {}
    }
  }, [audio])

  return <canvas ref={canvasRef} className="w-full h-12" width={600} height={48} />
}
