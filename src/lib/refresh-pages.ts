import { revalidatePath } from "next/cache";

// Call at the end of every Server Action that changes data.
//
// The menu links load their whole page in the background ahead of the tap
// (`prefetch` on the links in `nav-links.tsx` and `mobile-tab-bar.tsx`), so
// a tap shows the page at once. After a change those copies are out of date:
// a new assignment must show on the plan too. `refresh()` from next/cache
// re-renders only the current page and keeps the others. `revalidatePath`
// on the root layout drops every page kept in the browser, and re-renders
// the current one in the action's response, like `refresh()` did.
export function refreshPages() {
  revalidatePath("/", "layout");
}
