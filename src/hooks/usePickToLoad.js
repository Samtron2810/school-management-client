import { useCallback, useEffect, useRef, useState } from "react";

import { asArray } from "../utils/apiData";

export const MIN_SEARCH = 2;

const readStored = (key) => {
  try {
    return window.sessionStorage.getItem(key) || "";
  } catch {
    return "";
  }
};

const writeStored = (key, value) => {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
  } catch {
    // storage unavailable (private window etc.) — the choice just isn't kept
  }
};

// "Pick a group to load" lists. Nothing is fetched until the user either
//   - picks a group in the dropdown   -> mode "group":  fetcher(groupParams(group))
//   - or types 2+ letters with no group picked -> mode "search": fetcher({ search })
// Otherwise the page is idle and makes no request.
//
//   const list = usePickToLoad({
//     storageKey: "students",
//     fetcher: studentService.list,
//     groupParams: (group) => ({ class: group }),
//   });
//
// `list.search` is the raw text in the search box. In "group" mode pages
// filter the loaded rows with it locally (use list.localSearch); in
// "search" mode the server already did the matching.
export default function usePickToLoad({
  storageKey,
  fetcher,
  groupParams,
  globalSearch = true, // false: no "search everyone" (server has no search)
}) {
  const key = `pick:${storageKey}`;
  const [group, setGroupState] = useState(() => readStored(key));
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [state, setState] = useState({ key: null, data: [], loading: false, error: null });

  const fetcherRef = useRef(fetcher);
  const requestId = useRef(0);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const setGroup = useCallback(
    (value) => {
      setGroupState(value);
      writeStored(key, value);
    },
    [key],
  );

  // Wait for the user to stop typing before searching the server.
  useEffect(() => {
    const id = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(id);
  }, [search]);

  const mode = group
    ? "group"
    : globalSearch && debounced.length >= MIN_SEARCH
      ? "search"
      : "idle";

  const params =
    mode === "group"
      ? groupParams(group)
      : mode === "search"
        ? { search: debounced }
        : null;
  const paramsKey = params ? JSON.stringify(params) : "";

  const load = useCallback(async () => {
    const current = paramsKey ? JSON.parse(paramsKey) : null;
    if (!current) return;
    const id = ++requestId.current;
    setState((prev) => ({ ...prev, key: paramsKey, loading: true, error: null }));
    try {
      const result = await fetcherRef.current(current);
      if (id === requestId.current)
        setState({ key: paramsKey, data: asArray(result), loading: false, error: null });
    } catch (error) {
      // the axios interceptor already toasted it
      if (id === requestId.current)
        setState({ key: paramsKey, data: [], loading: false, error });
    }
  }, [paramsKey]);

  useEffect(() => {
    if (!paramsKey) {
      requestId.current++; // drop any response still in flight
      return undefined;
    }
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [paramsKey, load]);

  const idle = mode === "idle";
  // Rows only count when they belong to the current selection, so switching
  // groups never flashes the previous group's list.
  const fresh = !idle && state.key === paramsKey;

  return {
    group,
    setGroup,
    search,
    setSearch,
    mode,
    idle,
    data: fresh ? state.data : [],
    loading: !idle && (!fresh || state.loading),
    error: fresh ? state.error : null,
    refetch: load,
    // The text rows should be filtered with on the client (group mode only).
    localSearch: mode === "group" ? search.trim().toLowerCase() : "",
    // True while 1 letter is typed: tells the page to hint "type 2+ letters".
    globalSearch,
    tooShort: globalSearch && !group && search.trim().length > 0 && search.trim().length < MIN_SEARCH,
  };
}
