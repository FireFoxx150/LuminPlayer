import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../services/audioEngine';

interface AudioVisualizerProps {
  mode: 'bars' | 'wave' | 'circle' | 'off';
  theme?: 'amber' | 'cyber' | 'emerald' | 'ice';
  className?: string;
  isPlaying?: boolean;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  mode,
  theme = 'amber',
  className = '',
  isPlaying = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const peaksRef = useRef<number[]>([]);

  useEffect(() => {
    if (mode === 'off' || !isPlaying) {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = canvas.parentElement?.clientWidth || 600);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 200);

    const handleResize = () => {
      if (!canvas.parentElement) return;
      width = canvas.width = canvas.parentElement.clientWidth;
      height = canvas.height = canvas.parentElement.clientHeight;
    };

    window.addEventListener('resize', handleResize);

    const render = () => {
      animFrameRef.current = requestAnimationFrame(render);

      ctx.clearRect(0, 0, width, height);

      if (mode === 'bars') {
        const freqData = audioEngine.getFrequencyData();
        if (!freqData) {
          // Draw subtle idle line
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.beginPath();
          ctx.moveTo(0, height / 2);
          ctx.lineTo(width, height / 2);
          ctx.stroke();
          return;
        }

        const barCount = Math.min(64, Math.floor(width / 8));
        const barWidth = (width / barCount) - 2;
        const step = Math.floor(freqData.length / barCount);

        if (peaksRef.current.length !== barCount) {
          peaksRef.current = new Array(barCount).fill(0);
        }

        for (let i = 0; i < barCount; i++) {
          const val = freqData[i * step] || 0;
          const barHeight = Math.max(3, (val / 255) * (height - 12));
          const x = i * (barWidth + 2);
          const y = height - barHeight;

          // Peak falloff
          if (barHeight > peaksRef.current[i]) {
            peaksRef.current[i] = barHeight;
          } else {
            peaksRef.current[i] = Math.max(0, peaksRef.current[i] - 1.2);
          }

          // Dynamic gradient based on theme
          const grad = ctx.createLinearGradient(0, height, 0, 0);
          if (theme === 'amber') {
            grad.addColorStop(0, '#f97316');
            grad.addColorStop(0.6, '#fbbf24');
            grad.addColorStop(1, '#ffedd5');
          } else if (theme === 'cyber') {
            grad.addColorStop(0, '#a855f7');
            grad.addColorStop(0.6, '#ec4899');
            grad.addColorStop(1, '#38bdf8');
          } else if (theme === 'emerald') {
            grad.addColorStop(0, '#059669');
            grad.addColorStop(0.6, '#10b981');
            grad.addColorStop(1, '#a7f3d0');
          } else {
            grad.addColorStop(0, '#0284c7');
            grad.addColorStop(0.6, '#38bdf8');
            grad.addColorStop(1, '#e0f2fe');
          }

          ctx.fillStyle = grad;
          // Rounded top bar
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, [3, 3, 0, 0]);
          ctx.fill();

          // Peak indicator
          const peakY = height - peaksRef.current[i] - 2;
          ctx.fillStyle = theme === 'amber' ? '#ffedd5' : '#ffffff';
          ctx.fillRect(x, Math.max(2, peakY), barWidth, 2);
        }
      } else if (mode === 'wave') {
        const timeData = audioEngine.getTimeDomainData();
        if (!timeData) return;

        ctx.lineWidth = 2.5;
        ctx.strokeStyle = theme === 'amber' ? '#f97316' : '#38bdf8';
        ctx.shadowBlur = 10;
        ctx.shadowColor = theme === 'amber' ? 'rgba(249, 115, 22, 0.7)' : 'rgba(56, 189, 248, 0.7)';

        ctx.beginPath();
        const sliceWidth = width / timeData.length;
        let x = 0;

        for (let i = 0; i < timeData.length; i++) {
          const v = timeData[i] / 128.0; // 0 to 2
          const y = (v * height) / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }

        ctx.lineTo(width, height / 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (mode === 'circle') {
        const freqData = audioEngine.getFrequencyData();
        if (!freqData) return;

        const centerX = width / 2;
        const centerY = height / 2;
        const radius = Math.min(centerX, centerY) * 0.45;
        const numPoints = 64;
        const angleStep = (Math.PI * 2) / numPoints;

        ctx.save();
        ctx.translate(centerX, centerY);

        // Outer glow circle
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.15)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Radiating spokes
        for (let i = 0; i < numPoints; i++) {
          const angle = i * angleStep;
          const val = freqData[i * 2] || 0;
          const barLen = (val / 255) * (radius * 0.75);

          const x1 = Math.cos(angle) * radius;
          const y1 = Math.sin(angle) * radius;
          const x2 = Math.cos(angle) * (radius + barLen);
          const y2 = Math.sin(angle) * (radius + barLen);

          ctx.strokeStyle = theme === 'amber' ? '#f97316' : '#38bdf8';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }

        ctx.restore();
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [mode, theme, isPlaying]);

  if (mode === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-full pointer-events-none ${className}`}
    />
  );
};
