"use client";

import { useActionState } from "react";
import { saveDetails, type FormState } from "@/app/(members)/profile/actions";
import { Alert, Button, Checkbox, ChoiceGroup, Radio, TextInput } from "@/components/ui";
import type { MyProfile } from "@/lib/me";

const idle: FormState = { status: "idle" };

/** Name, miles or kilometers, and WTFNB+, saved together. */
export function MyDetailsForm({ profile }: { profile: Pick<MyProfile, "name" | "units" | "wtfnb"> }) {
  const [state, save, saving] = useActionState(saveDetails, idle);

  return (
    // Remount when the saved values change, so the fields show them.
    <form action={save} key={JSON.stringify(profile)} className="flex flex-col gap-8">
      <TextInput
        label="Name"
        hint="Shown to other members on event lists."
        name="name"
        defaultValue={profile.name}
        autoComplete="name"
        maxLength={80}
      />
      <ChoiceGroup legend="Distances and speeds">
        <Radio name="units" value="mph" label="Miles (mi, mph)" defaultChecked={profile.units === "mph"} />
        <Radio name="units" value="km" label="Kilometers (km, km/h)" defaultChecked={profile.units === "km"} />
      </ChoiceGroup>
      <ChoiceGroup legend="WTFNB+" optional>
        <Checkbox
          name="wtfnb"
          label="I identify as WTFNB+"
          hint="Lets you reply to WTFNB+ only events. Other members can see this."
          defaultChecked={profile.wtfnb}
        />
      </ChoiceGroup>
      {state.status !== "idle" && (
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
