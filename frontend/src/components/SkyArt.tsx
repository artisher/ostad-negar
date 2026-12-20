import { useId } from "react";
import type { DayPart } from "@/lib/dayPart";

const CLOUD = "M15 50a10 10 0 0 1-.8-20 14 14 0 0 1 26.2-2A11.2 11.2 0 0 1 41 50Z";

/** The sky at the time of a class: morning sun, sun behind a cloud, sunset, or the moon. */
export default function SkyArt({ part, size = 30 }: { part: DayPart; size?: number }) {
    // Every picture needs its own gradient names on the page
    const id = `sky${useId().replace(/\W/g, "")}`;
    const use = (name: string) => `url(#${id}${name})`;

    const gradients = (light: string, dark: string, glow: string) => (
        <>
            <radialGradient id={`${id}ball`} cx="38%" cy="32%" r="78%">
                <stop offset="0" stopColor={light} />
                <stop offset="1" stopColor={dark} />
            </radialGradient>
            <radialGradient id={`${id}glow`}>
                <stop offset=".5" stopColor={glow} stopOpacity=".45" />
                <stop offset="1" stopColor={glow} stopOpacity="0" />
            </radialGradient>
        </>
    );

    return (
        <svg width={size} height={size} viewBox="0 0 56 56" fill="none" aria-hidden="true" className="shrink-0">
            {part === "morning" && (
                <>
                    <defs>{gradients("#FFE49A", "#F2B84B", "#FFE3A0")}</defs>
                    <circle cx="28" cy="28" r="28" fill={use("glow")} />
                    <circle cx="28" cy="28" r="17" fill={use("ball")} />
                </>
            )}
            {part === "afternoon" && (
                <>
                    <defs>
                        {gradients("#FFE49A", "#F2BC55", "#FFF0C4")}
                        <linearGradient id={`${id}cloud`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#FFFFFF" />
                            <stop offset="1" stopColor="#E3EDF5" />
                        </linearGradient>
                    </defs>
                    <circle cx="35" cy="21" r="21" fill={use("glow")} />
                    <circle cx="35" cy="21" r="14" fill={use("ball")} />
                    <path d={CLOUD} fill={use("cloud")} />
                </>
            )}
            {part === "evening" && (
                <>
                    <defs>
                        {gradients("#FBC58B", "#E07A4F", "#FFDDB8")}
                        <clipPath id={`${id}horizon`}>
                            <path d="M0 0h56v40H0Z" />
                        </clipPath>
                    </defs>
                    <g clipPath={use("horizon")}>
                        <circle cx="28" cy="38" r="28" fill={use("glow")} />
                        <circle cx="28" cy="38" r="18" fill={use("ball")} />
                    </g>
                    <path d="M5 40.5h46" stroke="#A9584A" strokeOpacity=".55" strokeWidth="1.5" strokeLinecap="round" />
                </>
            )}
            {part === "night" && (
                <>
                    <defs>
                        {gradients("#FBEFC0", "#E9C768", "#F6E3A0")}
                        <mask id={`${id}crescent`}>
                            <circle cx="26" cy="30" r="20" fill="#FFFFFF" />
                            <circle cx="35.5" cy="23" r="17" fill="#000000" />
                        </mask>
                    </defs>
                    <circle cx="27" cy="29" r="27" fill={use("glow")} opacity=".3" />
                    <circle cx="26" cy="30" r="20" fill={use("ball")} mask={use("crescent")} />
                    <circle cx="39" cy="17" r="1.2" fill="#FFFFFF" opacity=".8" />
                    <circle cx="48" cy="27" r=".9" fill="#FFFFFF" opacity=".6" />
                </>
            )}
        </svg>
    );
}
