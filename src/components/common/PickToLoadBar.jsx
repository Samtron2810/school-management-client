import SearchInput from "./SearchInput";
import Select from "../ui/Select";

// Dropdown (what to load) + search box, used by every "pick to load" page.
// With no group picked, typing 2+ letters searches everyone instead.
export default function PickToLoadBar({
  name,
  groupLabel,
  options,
  list,
  searchPlaceholder = "Search...",
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
      <Select
        name={name}
        value={list.group}
        onChange={(e) => list.setGroup(e.target.value)}
        options={[{ value: "", label: groupLabel }, ...options]}
        placeholder={groupLabel}
      />
      {(list.group || list.globalSearch) && (
      <SearchInput
        value={list.search}
        onChange={list.setSearch}
        placeholder={
          list.group
            ? `Filter this list...`
            : searchPlaceholder
        }
      />
      )}
    </div>
  );
}
