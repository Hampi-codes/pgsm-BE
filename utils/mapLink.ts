// Short Google Maps links (from the Share button) carry no coordinates, so the
// frontend cannot embed them. Expand them to the full URL before saving.

// Only these are ever requested, so a saved location can't make the server
// call arbitrary addresses.
const isShortMapLink = (url: URL) =>
  url.protocol === "https:" &&
  (url.hostname === "maps.app.goo.gl" ||
    (url.hostname === "goo.gl" && url.pathname.startsWith("/maps/")));

const isFullMapLink = (url: URL) =>
  /^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(url.hostname) &&
  (url.hostname.startsWith("maps.") || url.pathname.startsWith("/maps"));

// Returns the full URL for a short link; anything else, or any failure,
// returns the value unchanged so saving a PG never breaks.
export const expandMapLink = async (location: string): Promise<string> => {
  try {
    const url = new URL(location.trim().replace(/^http:/i, "https:"));
    if (!isShortMapLink(url)) return location;

    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    const target = response.headers.get("location");
    if (!target) return location;

    const expanded = new URL(target, url);
    return isFullMapLink(expanded) ? expanded.href : location;
  } catch {
    return location;
  }
};
