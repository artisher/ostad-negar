"use client";

import { UserRound } from "lucide-react";
import type { User } from "@/lib/storage";

/** The teacher's photo, or the first letter of their name. */
export default function Avatar({ user, className = "" }: { user: User | null; className?: string }) {
    const initial = user?.name.trim().charAt(0).toUpperCase();
    return (
        <span
            className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-edge bg-soft font-bold text-navy ${className}`}
        >
            {user?.photo ? (
                // A small, private picture from the API: next/image has nothing to add
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={`/api/me/photo?v=${encodeURIComponent(user.photo)}`}
                    alt=""
                    className="h-full w-full object-cover"
                />
            ) : (
                initial || <UserRound size={17} />
            )}
        </span>
    );
}
