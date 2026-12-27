import { EyeOff } from "lucide-react";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";

const THRESHOLD = 80; 

interface SwipeToHideProps {
  enabled: boolean;
  disabled: boolean;
  onHide: () => void;
  children: ReactNode;
}

export function SwipeToHide({ enabled, disabled, onHide, children }: SwipeToHideProps) {
  const [offset, setOffset] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiping = useRef(false);

  if (!enabled) return children;

  function reset() {
    start.current = null;
    setOffset(0);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    swiping.current = false;
    if (disabled || !event.isPrimary) return;
    start.current = { x: event.clientX, y: event.clientY };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;

    if (!swiping.current) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) > Math.abs(dx) || dx > 0) {
        start.current = null;
        return;
      }
      swiping.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    setOffset(Math.min(0, dx));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (swiping.current && start.current && event.clientX - start.current.x <= -THRESHOLD) {
      onHide();
    }
    reset();
  }

  return (
    <div className="relative overflow-hidden rounded-md">
      {offset < 0 && (
        <div
          aria-hidden
          className={`absolute inset-0 flex items-center justify-end pr-4 ${
            offset <= -THRESHOLD ? "bg-destructive text-white" : "bg-muted text-muted-foreground"
          }`}
        >
          <EyeOff size={20} />
        </div>
      )}
      <div
        className="relative touch-pan-y bg-sidebar"
        style={{
          transform: `translateX(${offset}px)`,
          transition: offset === 0 ? "transform 150ms ease-out" : "none",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={reset}
        onClickCapture={(event) => {
        
          if (swiping.current) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}