"use client";

import { useActionState, useState } from "react";
import { saveDetails, type FormState } from "@/app/(members)/profile/actions";
import { Alert, Button, Checkbox, ChoiceGroup, Radio, TextInput } from "@/components/ui";
import type { MyProfile } from "@/lib/me";

const idle: FormState = { status: "idle" };

/** Name, Slack link, miles or kilometers, and WTFNB+, saved together. */
export function MyDetailsForm({ profile }: { profile: Pick<MyProfile, "name" | "units" | "wtfnb" | "wtfnbShown" | "slackUrl"> }) {
  const [state, save, saving] = useActionState(saveDetails, idle);
  const errorOn = (field: string) => (state.status === "error" && state.field === field ? state.message : undefined);

  return (
    // Remount when the saved values change, so the fields show them.
    <form action={save} key={JSON.stringify(profile)} className="flex flex-col gap-8">
      <TextInput
        label="Name"
        missing="Please enter your name"
        error={errorOn("name")}
        hint="Shown to other members on event lists."
        name="name"
        defaultValue={profile.name}
        autoComplete="name"
        maxLength={80}
      />
      <SlackField saved={profile.slackUrl} error={errorOn("slack_url")} />
      <ChoiceGroup legend="Distances and speeds">
        <Radio name="units" value="mph" label="Miles (mi, mph)" defaultChecked={profile.units === "mph"} />
        <Radio name="units" value="km" label="Kilometers (km, km/h)" defaultChecked={profile.units === "km"} />
      </ChoiceGroup>
      <WtfnbFields saved={profile.wtfnb} shown={profile.wtfnbShown} />
      {state.status !== "idle" && !(state.status === "error" && state.field) && (
        <Alert tone={state.status === "error" ? "error" : "success"} title={state.message} />
      )}
      <div>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save details"}
        </Button>
      </div>
    </form>
  );
}

/** Private unless the member chooses to show it, which is only asked once it's ticked. */
function WtfnbFields({ saved, shown }: { saved: boolean; shown: boolean }) {
  const [on, setOn] = useState(saved);
  return (
    <ChoiceGroup legend="WTFNB+" optional>
      <Checkbox
        name="wtfnb"
        label="I identify as WTFNB+"
        hint="Lets you reply to WTFNB+ only events. Only you and the admins can see this, unless you choose to show it on your profile."
        checked={on}
        onChange={(e) => setOn(e.target.checked)}
      />
      {on && (
        <Checkbox
          name="wtfnb_shown"
          label="Show it on my profile"
          hint="Other members will see a WTFNB+ label when they open your profile."
          defaultChecked={shown}
        />
      )}
    </ChoiceGroup>
  );
}

/** Keeps what was typed, so a link with a mistake in it stays put to be fixed. */
function SlackField({ saved, error }: { saved: string; error?: string }) {
  const [url, setUrl] = useState(saved);
  return (
    <TextInput
      label="Slack profile link"
      error={error}
      optional
      hint="Using Slack's desktop app, open your profile, then the three dots, then Copy link to profile. This link will be shown to other members on your calendar app profile."
      name="slack_url"
      inputMode="url"
      placeholder="https://…slack.com/team/…"
      value={url}
      onChange={(e) => setUrl(e.target.value)}
      maxLength={300}
    />
  );
}
