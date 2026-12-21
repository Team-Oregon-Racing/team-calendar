// The member's light, dark or system choice, remembered on this device only
// (so a phone and a laptop can differ). Safe in server and browser code.

export type Appearance = "system" | "light" | "dark";

export const APPEARANCE_KEY = "appearance";

/** Runs before the page draws, so a chosen appearance never flashes the wrong colours. */
export const appearanceScript = `try{var a=localStorage.getItem("${APPEARANCE_KEY}");if(a==="light"||a==="dark")document.documentElement.dataset.theme=a}catch(e){}`;
