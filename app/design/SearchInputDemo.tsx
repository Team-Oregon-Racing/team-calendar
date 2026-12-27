"use client";

import { useState } from "react";
import { SearchInput } from "@/components/ui";

export function SearchInputDemo() {
  const [text, setText] = useState("coffee");
  return <SearchInput label="Search events" value={text} onChange={setText} />;
}
