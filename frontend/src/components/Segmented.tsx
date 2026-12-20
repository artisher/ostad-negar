/** Two or three choices next to each other, all visible at once. */
export default function Segmented<T extends string>({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: T;
    options: { value: T; label: string; icon?: React.ReactNode }[];
    onChange: (value: T) => void;
}) {
    return (
        <div role="group" aria-label={label} className="flex gap-1 rounded-xl border border-line bg-canvas p-1">
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    aria-pressed={option.value === value}
                    onClick={() => onChange(option.value)}
                    className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                        option.value === value ? "bg-navy text-white" : "text-slate-600 hover:bg-white"
                    }`}
                >
                    {option.icon}
                    {option.label}
                </button>
            ))}
        </div>
    );
}
