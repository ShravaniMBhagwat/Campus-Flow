import { useEffect } from "react";

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Campus Flow` : "Campus Flow";
  }, [title]);
}
