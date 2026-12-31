import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

/** A label above its field, tied together: tapping the label opens the field, and screen readers say it. */
export default function FormField({ label, children }: { label: ReactNode; children: ReactNode }) {
    const id = useId();
    const isField = isValidElement(children) && ["input", "select", "textarea"].includes(String(children.type));

    return (
        <div>
            <label htmlFor={isField ? id : undefined} className="mb-2 block text-sm font-medium text-navy">
                {label}
            </label>
            {isField ? cloneElement(children as ReactElement<{ id?: string }>, { id }) : children}
        </div>
    );
}
