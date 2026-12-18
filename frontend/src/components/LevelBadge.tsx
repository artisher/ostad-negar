/** A student's or class's level (A1-C2); every level has its own colour (see globals.css). */
export default function LevelBadge({ level, className = "" }: { level: string; className?: string }) {
    return (
        <span
            data-level={level}
            className={`level-badge inline-block rounded-lg px-2.5 py-1 text-xs font-bold ${className}`}
        >
            {level}
        </span>
    );
}
