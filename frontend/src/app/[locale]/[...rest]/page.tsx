import { notFound } from "next/navigation";

// Any unknown address inside a language (e.g. /fa/something) shows the 404 page.
export default function CatchAllPage() {
    notFound();
}
