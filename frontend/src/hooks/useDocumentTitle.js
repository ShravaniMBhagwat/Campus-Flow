import { useEffect } from "react";

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | KKW Admission Portal` : "KKW Admission Portal";
  }, [title]);
}
