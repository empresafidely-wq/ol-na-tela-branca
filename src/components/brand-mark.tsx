import { Heart } from "lucide-react";

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-1 ${className}`}>
      Fidely
      <Heart
        aria-hidden="true"
        className="size-[0.78em] translate-y-[0.04em] fill-red-500 text-red-500"
        strokeWidth={2.5}
      />
    </span>
  );
}
