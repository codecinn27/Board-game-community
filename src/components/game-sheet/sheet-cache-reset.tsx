"use client";

import { useEffect } from "react";
import { clearSheetCache } from "./sheet-store";

/**
 * Drops every fetched sheet when the page shows (spec 0019, AC-10). Placed on
 * the sign in and location pages: a sheet fetched by a visitor has no
 * locations, and one fetched by a member may have them, so neither may outlive
 * a change of who is signed in.
 */
export function SheetCacheReset() {
  useEffect(() => {
    clearSheetCache();
  }, []);
  return null;
}
