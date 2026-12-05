import useSettings from "~/settings/useSettings";

// Whether the visitor chose the classic view. False in the pre-rendered page and while it hydrates: the stylesheets
// draw the view from `data-layout` on <html>, so this only switches behaviour (what a click does, animations).
function useClassicLayout(): boolean {
  const [{ layout }] = useSettings();
  return layout === "classic";
}

export default useClassicLayout;
