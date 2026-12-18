import { AlertCircle } from "lucide-react";

/** The red line under a field that is empty or wrong. */
export default function FieldError({ children }: { children?: React.ReactNode }) {
    if (!children) return null;
    return (
        <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700">
            <AlertCircle size={14} className="shrink-0" />
            {children}
        </p>
    );
}

/** Brings the first wrong field into view, once the red marks are on the page. */
export function showFirstError(form: HTMLFormElement) {
    window.setTimeout(() => {
        const field = form.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]');
        field?.scrollIntoView({ block: "center" });
        field?.focus({ preventScroll: true });
    }, 0);
}
