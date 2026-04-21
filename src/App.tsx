import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Gamepad2 } from 'lucide-react';

const TRACKS = [
  {
    id: 1,
    title: "Neon Nights",
    artist: "AI Synthwave",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    colorClass: "text-fuchsia-400",
    glowClass: "shadow-[0_0_20px_#e879f9]",
    borderClass: "border-fuchsia-500",
    colorCode: "#e879f9"
  },
  {
    id: 2,
    title: "Cyber City",
    artist: "AI Darksynth",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    colorClass: "text-cyan-400",
    glowClass: "shadow-[0_0_20px_#22d3ee]",
    borderClass: "border-cyan-500",
    colorCode: "#22d3ee"
  },
  {
    id: 3,
    title: "Grid Runner",
    artist: "AI Outrun",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
    colorClass: "text-lime-400",
    glowClass: "shadow-[0_0_20px_#a3e635]",
    borderClass: "border-lime-500",
    colorCode: "#a3e635"
  }
];

const BOARD_SIZE = 20;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  
  // Audio state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [volume, setVolume] = useState(0.5);

  // Game state
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [isGameStarted, setIsGameStarted] = useState(false);

  // Mutable refs for game loop to avoid stale closures
  const currentTrackIndexRef = useRef(0);
  const requestRef = useRef<number>(0);
  const lastUpdateRef = useRef<number>(0);
  
  const speedRef = useRef(80);
  const snakeRef = useRef([{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]);
  const foodRef = useRef({ x: 15, y: 15 });
  const directionRef = useRef({ x: 1, y: 0 }); // moving right
  const directionsQueueRef = useRef<{x: number, y: number}[]>([]);
  const scoreRef = useRef(0);
  const gameOverRef = useRef(false);
  const isPlayingRef = useRef(false); // Game playing state (vs paused)

  useEffect(() => {
    currentTrackIndexRef.current = currentTrackIndex;
  }, [currentTrackIndex]);

  // Audio effect
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      if (isPlaying) {
        audioRef.current.play().catch(e => console.error("Audio play failed:", e));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, currentTrackIndex, volume]);

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const skipNext = () => {
    setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
    setIsPlaying(true);
  };

  const skipPrev = () => {
    setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
    setIsPlaying(true);
  };

  const handleTrackEnd = () => skipNext();

  // Game Logic
  const placeFood = () => {
    let newFood;
    while(true) {
      newFood = {
        x: Math.floor(Math.random() * BOARD_SIZE),
        y: Math.floor(Math.random() * BOARD_SIZE)
      };
      if (!snakeRef.current.some(segment => segment.x === newFood.x && segment.y === newFood.y)) {
        break;
      }
    }
    foodRef.current = newFood;
  };

  const startGame = () => {
    snakeRef.current = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    directionRef.current = { x: 1, y: 0 };
    directionsQueueRef.current = [];
    scoreRef.current = 0;
    speedRef.current = 80;
    gameOverRef.current = false;
    isPlayingRef.current = true;
    
    setScore(0);
    setGameOver(false);
    setIsGameStarted(true);
    placeFood();

    if (!isPlaying) {
      setIsPlaying(true);
    }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const width = canvasRef.current!.width;
    const height = canvasRef.current!.height;
    const cellSize = width / BOARD_SIZE;

    // Clear background
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, width, height);

    // Grid lines
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1;
    for (let i = 0; i <= BOARD_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cellSize, 0);
        ctx.lineTo(i * cellSize, height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cellSize);
        ctx.lineTo(width, i * cellSize);
        ctx.stroke();
    }

    if (gameOverRef.current) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, 0, width, height);
        return;
    }

    const currentTrackColor = TRACKS[currentTrackIndexRef.current].colorCode;

    // Draw food
    ctx.fillStyle = '#ff0055'; // Pink food
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#ff0055';
    ctx.beginPath();
    ctx.arc(
        foodRef.current.x * cellSize + cellSize / 2,
        foodRef.current.y * cellSize + cellSize / 2,
        cellSize / 3,
        0,
        2 * Math.PI
    );
    ctx.fill();
    ctx.shadowBlur = 0; // Reset for snake if distinct
    
    // Draw snake
    const totalSegments = snakeRef.current.length;
    snakeRef.current.forEach((segment, index) => {
      ctx.globalAlpha = index === 0 ? 1 : Math.max(0.1, 1 - (index / totalSegments));
      ctx.fillStyle = index === 0 ? '#ffffff' : currentTrackColor;
      ctx.shadowBlur = index === 0 ? 20 : 15;
      ctx.shadowColor = index === 0 ? '#ffffff' : currentTrackColor;
      
      const pad = index === 0 ? 1 : 1 + (index / totalSegments) * 4;
      ctx.fillRect(
        segment.x * cellSize + pad,
        segment.y * cellSize + pad,
        cellSize - pad * 2,
        cellSize - pad * 2
      );
    });

    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
  };

  const update = (time: number) => {
    if (!lastUpdateRef.current) lastUpdateRef.current = time;
    const deltaTime = time - lastUpdateRef.current;

    if (isPlayingRef.current && !gameOverRef.current) {
      if (deltaTime > speedRef.current) {
        if (directionsQueueRef.current.length > 0) {
          directionRef.current = directionsQueueRef.current.shift()!;
        }

        const head = snakeRef.current[0];
        const newHead = {
          x: head.x + directionRef.current.x,
          y: head.y + directionRef.current.y
        };

        if (
          newHead.x < 0 ||
          newHead.x >= BOARD_SIZE ||
          newHead.y < 0 ||
          newHead.y >= BOARD_SIZE ||
          snakeRef.current.some(segment => segment.x === newHead.x && segment.y === newHead.y)
        ) {
          gameOverRef.current = true;
          isPlayingRef.current = false;
          setGameOver(true);
        } else {
          snakeRef.current.unshift(newHead);

          if (newHead.x === foodRef.current.x && newHead.y === foodRef.current.y) {
            scoreRef.current += 10;
            setScore(scoreRef.current);
            speedRef.current = Math.max(40, speedRef.current - 2);
            placeFood();
          } else {
            snakeRef.current.pop();
          }
        }
        lastUpdateRef.current = time;
      }
    }

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) draw(ctx);
    }

    requestRef.current = requestAnimationFrame(update);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === ' ' && !isPlayingRef.current && !gameOverRef.current) {
        startGame();
        return;
      }
      
      if (e.key === ' ' && gameOverRef.current) {
        startGame();
        return;
      }

      if (!isPlayingRef.current || gameOverRef.current) return;

      const lastDir = directionsQueueRef.current.length > 0
        ? directionsQueueRef.current[directionsQueueRef.current.length - 1]
        : directionRef.current;

      let newDir = null;
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (lastDir.y === 0) newDir = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          if (lastDir.y === 0) newDir = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (lastDir.x === 0) newDir = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (lastDir.x === 0) newDir = { x: 1, y: 0 };
          break;
      }

      if (newDir && directionsQueueRef.current.length < 3) {
        directionsQueueRef.current.push(newDir);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(requestRef.current);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col items-center justify-center p-4 font-mono overflow-hidden relative selection:bg-fuchsia-500/30">
      <div className="fixed inset-0 pointer-events-none neon-grid z-0" />
      
      <div 
        className="fixed inset-0 opacity-15 pointer-events-none transition-colors duration-1000 z-0"
        style={{
           background: `radial-gradient(circle at center, ${TRACKS[currentTrackIndex]?.colorCode} 0%, transparent 70%)`
        }} 
      />

      {/* Header */}
      <header className="z-10 mb-8 text-center flex flex-col items-center mt-6">
        <h1 className="text-4xl md:text-5xl font-black tracking-[0.2em] mb-2" style={{
           textShadow: `0 0 15px ${TRACKS[currentTrackIndex].colorCode}`,
           color: '#fff'
        }}>
          SYNTHSNAKE
        </h1>
        <div className="flex gap-4 items-center text-sm md:text-base font-semibold">
          <span className="opacity-90">SCORE: {score.toString().padStart(4, '0')}</span>
          <span className="opacity-40">|</span>
          <span className="opacity-90 flex items-center gap-2">
            <Gamepad2 size={16} /> 
            {isGameStarted ? 'PLAYING' : gameOver ? 'GAME OVER' : 'PRESS SPACE'}
          </span>
        </div>
      </header>

      {/* Game Board */}
      <div className={`z-10 relative p-1 rounded-xl border border-white/20 bg-gray-900/60 backdrop-blur-md ${isGameStarted ? TRACKS[currentTrackIndex].glowClass : 'shadow-[0_0_15px_rgba(255,255,255,0.1)]'} transition-all duration-500`}>
        <canvas
          ref={canvasRef}
          width={400}
          height={400}
          className="rounded bg-black display-block max-w-[90vw] max-h-[50vh] object-contain border border-white/5"
        />
        {!isGameStarted && !gameOver && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded backdrop-blur-sm">
            <button 
              onClick={startGame}
              className={`px-8 py-3 rounded border-2 ${TRACKS[currentTrackIndex].borderClass} ${TRACKS[currentTrackIndex].colorClass} font-bold tracking-[0.1em] hover:bg-white/10 transition-all active:scale-95 shadow-[0_0_10px_currentColor]`}
            >
              START SYSTEM
            </button>
          </div>
        )}
        {gameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 rounded backdrop-blur-sm border border-rose-500/50 shadow-[inset_0_0_50px_rgba(225,29,72,0.3)]">
            <span className="text-rose-500 font-bold text-3xl md:text-4xl drop-shadow-[0_0_10px_#e11d48] mb-4 tracking-widest text-center">
              SYSTEM<br/>FAILURE
            </span>
            <span className="mb-6 opacity-90 text-lg">FINAL SCORE: {score}</span>
            <button 
              onClick={startGame}
              className={`px-8 py-3 rounded border-2 ${TRACKS[currentTrackIndex].borderClass} ${TRACKS[currentTrackIndex].colorClass} font-bold tracking-[0.1em] hover:bg-white/10 transition-all active:scale-95 shadow-[0_0_10px_currentColor]`}
            >
              REBOOT
            </button>
          </div>
        )}
      </div>

      {/* Music Player */}
      <div className="z-10 mt-8 w-full max-w-[400px] p-6 rounded-2xl border border-white/10 bg-black/40 backdrop-blur-xl flex flex-col items-center shadow-2xl">
        <audio 
          ref={audioRef}
          src={TRACKS[currentTrackIndex].url}
          onEnded={handleTrackEnd}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
        
        {/* Current Track Info */}
        <div className="text-center mb-6 w-full">
          <div className="text-[10px] uppercase tracking-[0.3em] opacity-50 mb-2">NOW PLAYING</div>
          <h2 className={`text-xl font-bold ${TRACKS[currentTrackIndex].colorClass} drop-shadow-[0_0_8px_currentColor] transition-colors truncate px-2`}>
            {TRACKS[currentTrackIndex].title}
          </h2>
          <p className="text-xs opacity-60 mt-1 uppercase tracking-widest">{TRACKS[currentTrackIndex].artist}</p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-6 mb-2">
          <button onClick={skipPrev} className="p-2 rounded-full hover:bg-white/10 transition-colors opacity-70 hover:opacity-100">
            <SkipBack size={20} />
          </button>
          
          <button 
            onClick={togglePlay} 
            className={`p-4 rounded-full border border-white/20 bg-gray-800 hover:bg-gray-700 transition-all active:scale-95 ${isPlaying ? TRACKS[currentTrackIndex].glowClass : ''}`}
          >
            {isPlaying ? <Pause size={24} className={TRACKS[currentTrackIndex].colorClass} /> : <Play size={24} className="translate-x-0.5 text-white" />}
          </button>

          <button onClick={skipNext} className="p-2 rounded-full hover:bg-white/10 transition-colors opacity-70 hover:opacity-100">
            <SkipForward size={20} />
          </button>
        </div>

        {/* Volume */}
        <div className="w-full mt-4 flex items-center gap-3 opacity-50 hover:opacity-100 transition-opacity px-4">
          <VolumeX size={14} onClick={() => setVolume(0)} className="cursor-pointer" />
          <input 
            type="range" 
            min="0" 
            max="1" 
            step="0.01" 
            value={volume} 
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="flex-1 h-1 bg-gray-800 rounded appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
          />
          <Volume2 size={14} onClick={() => setVolume(1)} className="cursor-pointer" />
        </div>
      </div>
    </div>
  );
}
