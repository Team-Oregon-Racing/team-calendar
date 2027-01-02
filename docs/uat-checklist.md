# Testing checklist

Scripted tasks for trying the calendar as each sample person. Tick each
box as you go, and write anything odd, confusing or slow under **Notes**.
Nothing here is real: every person and event is made up.

**Where:** the staging address on your phone first, then on a computer.
**Light and dark:** do one pass with your phone in light mode and one in
dark mode (phone Settings > Display).
**Switching people:** open `/test-as` (or tap **Switch person** in the
yellow banner) and tap **Test as** next to a name.

Sample events used below: 🚀 Rocket Ride, Saturday Coffee Ride,
WTFNB+ Gravel Explorer, Zwift Team Ride, Winter Social, Foxglove Omnium,
Mossy Log XC, Tuesday No-Drop, Board Meeting, Thursday Hill Repeats, Sunday
Mountain Ride, Trail Work Day, Track Intro Night, Bikepacking Overnighter and Team Camp.

Dates are set when the sample events are loaded. If most have passed, ask Claude
to refresh them (see `docs/staging.md`).

---

## Round 1: prototype (members' pages and replies)

### Signed out

- [ ] Open the staging address. You land on the sign-in page.
- [ ] Try `stranger@example.com`. You're told this email isn't on the
      member list, and no email is sent.
- [ ] *Later, once email sign-in is set up on staging (email steps):* sign in
      with your own email. The link arrives and signs you in.
- [ ] *Later:* open the link from the email a second time. You're told it
      didn't work and can ask for a new one.

### Lee Lead (leads a pace group, and is an admin too)

- [ ] Home page: 🚀 Rocket Ride shows "You're leading".
- [ ] Open 🚀 Rocket Ride. Your reply comes first, then the details, then
      who's going. The details show the distance and route, and the A group with
      Lee as lead, Sam Sweep as sweep, and speeds in mph.
- [ ] "Your reply" shows "Pace group lead: A group".
- [ ] Tap **Edit reply** and change Lee's reply to Maybe, then back to Going in
      the A group. The drawer closes and the lists update each time.

- [ ] **Can't make it:** edit Lee's reply again and pick Not going. It warns that Lee
      will be taken off as lead. Save: the A group's lead says "Not yet assigned".
      As Alex, **Admin** lists it under "Needs a lead or sweep", saying Lee can't make it. Tap **Choose a lead**,
      pick Lee again and save. It leaves the list, without opening the event form.
- [ ] Saturday Coffee Ride is organized by River City Bicycles, so its pace group has no
      lead or sweep, and Alex sees no **Leads and sweeps** button there. In **Edit
      event**, the lead and sweep menus appear only when the organizer is Team Oregon.
- [ ] As Alex on 🚀 Rocket Ride, **Leads and sweeps** changes any group's lead or
      sweep. **Edit event** below it is for everything else.
- [ ] **Photo:** on Profile, tap **Add a photo** and pick any picture that isn't of
      a real person. It shows on Profile and beside Lee's name under "Who's going"
      on 🚀 Rocket Ride. **Change photo** swaps it, and **Remove photo**
      brings the initials back.

### Eve Events (event manager)

Event managers add any event, and look after Team Oregon's own, without the rest of Admin.

- [ ] The navigation says **Manage** instead of Admin. It lists volunteers and spots
      that need a lead or sweep, and has **Add event**, but no Integrations, Reports or
      Organizers tabs. Opening `/admin/reports` says the page can't be found.
- [ ] **Add event:** any organizer can be chosen, and **Add new…** works, as for admins. "Who it's
      open to" has no **Admin only**. Add another club's ride, change its time, then cancel it.
      There's no **Suggest an event** in My events.
- [ ] Edit 🚀 Rocket Ride: its organizer can't be changed to another club.
- [ ] On a Team Oregon event, such as 🚀 Rocket Ride, the closed list at the top says
      **Event manager**. Open it for **Leads and sweeps**, **Duplicate**, **Edit event** and **Cancel event**.
      There's no **Feature this event**: featuring stays with admins.
- [ ] On another club's event that Eve didn't add, such as Saturday Coffee Ride or Mossy Log XC, there's
      no list at all. Board Meeting (admin only) isn't on the calendar.
- [ ] Approve a volunteer under **Manage**. On a past Team Oregon event, **Add people**
      works too.
- [ ] Eve's member page shows an **Event manager** tag.

### Sam Sweep

- [ ] 🚀 Rocket Ride shows "You're sweeping" on the home page and
      the event page.

### Riley Racer (uses km)

- [ ] 🚀 Rocket Ride shows distances in km and speeds in km/h.
- [ ] Open Foxglove Omnium. Riley shows as registered in two
      categories.
- [ ] Tap **Edit reply**, untick one category and save. Riley moves out of that category.
- [ ] Tick Volunteering, add a note and save. Riley appears under
      Volunteering with the note.
- [ ] Untick "I've signed up on the race website" and save. Riley moves from
      Registered to "Going, not registered yet", and a reminder to register
      shows under "Your reply". Cards say "Racing · not registered yet".
- [ ] Tap **I've registered** in the reminder. It goes away and Riley is back
      under Registered. Cards say "Racing · registered".
- [ ] Untick Racing, Volunteering and Spectating and try to save. You're
      asked to pick at least one.
- [ ] Still in the drawer, tap **Remove my reply**. Riley is off every list
      there, and the page says "You haven't replied yet".

### Morgan Member (everyday member)

- [ ] Saturday Coffee Ride: tap **Reply** (or **Edit reply**). Pick Going and
      the 45 miles distance. The Café 45
      pace group appears to choose. Save.
- [ ] Switch to 25 miles. The pace group choice disappears. Save.
- [ ] Winter Social: pick Not going and save. The counts change. Rides and races offer
      Not going too.
- [ ] On an event, tap the share icon beside its title. A phone offers messages, mail and
      other apps. Where there is no such list, it copies the link and says so. Only members can open it.
- [ ] Add an event. **Where** comes before **When**. Choose **Virtual**, and the times no longer ask about rolling out.
      Under each part, a line says what comes next.
- [ ] Add an event and choose **Next** without filling anything in, not even the kind of event. The next
      part opens anyway, and **Add event** points out what's missing. Choose **Group ride** then, and the
      questions for a ride appear.
- [ ] Start adding an event, then **Discard event**. It asks first: **Keep editing** goes back with everything
      still there. Discard it, and **Add event** again starts empty, and so does suggesting one.
      It also starts empty after you save. Leave by the menu instead, and what you typed is still there.
- [ ] Adding a virtual event: **Platform** is a dropdown. **Something else…** asks for its name.
- [ ] Zwift Team Ride shows a "Zwift" label with a screen icon, and a "Join on Zwift" link.
- [ ] Tuesday No-Drop says "Repeats: Every Tuesday" with links to the next dates.
      Reply to one date: the other dates stay unanswered.
- [ ] WTFNB+ Gravel Explorer shows where it rides, when and where to meet and
      roll out, and where it ends. Each address opens a map.
- [ ] Cards say "Team Oregon only" when an event is just for the team. Events open to
      the community, such as Saturday Coffee Ride, have no tag for it.
- [ ] Thursday Hill Repeats is marked Canceled, and so is one Tuesday No-Drop. You
      can't reply to them. On the calendar they have a red tint.
- [ ] **Chosen to lead:** as Alex, make Morgan the lead of a ride. Switch to Morgan: a message at the top of
      every page says so, until you close it. Messages show one at a time: close it, and the next one slides in.
- [ ] **Suggestion answered:** as Alex, decline one of Morgan's suggestions with a message. Morgan sees
      "Your suggestion wasn't added" at the top, with your message. With the app already open, both kinds
      of message show up by themselves within a minute.
- [ ] **Answered suggestions open:** as Riley, My events > Suggestions: tap anywhere on Midnight Century to see
      what was suggested and the answer. As Lee, E-bike Social Ride opens the event.
- [ ] **Event canceled:** as Morgan, a message at the top of every page says Thursday Hill Repeats is canceled,
      until you close it. It stays in My events, and under **Canceled** there too. Someone with nothing canceled
      has no **Canceled** section. As Alex, cancel a ride Morgan is going to: Morgan is told, and Alex isn't.
- [ ] **One date or the whole series:** the canceled Tuesday No-Drop says "This date is canceled" on its card.
      Its page says "This date in the series is canceled" and links to the next one. As Alex, cancel a recurring event's date and all later ones: they say
      "Rest of the series canceled". Cancel every date: "Whole series canceled". Restore them after.
- [ ] **Cancel from the event's page:** as Alex, open an event, then **Admin** > **Cancel event**. It asks the same as
      the end of the edit form, with a choice of dates for a recurring event. **Keep it** changes nothing. Once it's
      canceled, the list has **Restore event** instead. An event that's over has neither.
- [ ] **Who said they were going:** a canceled event's page has that heading and lists only the people who had replied. Its
      count says "1 said they were going · 1 maybe", on the card too. With no replies, both are gone. So are lead
      and sweep spots no one had. Restore it, and everything is back as it was.
- [ ] Trail Work Day says "All day". Track Intro Night says "Time TBD".
      Bikepacking Overnighter shows both of its days.
- [ ] Team Camp lists its rides, meals and clinic by day. Tap **Reply**, pick Going and
      untick a day. "Who's going" shows your days, and how many people are there each day.
- [ ] Open something on the camp's schedule and reply to it. **Team camp** at the top
      goes back. On Upcoming it has the "⛺ Team camp" tag.
- [ ] Sunday Mountain Ride has two pace groups and no distances. Reply and pick one.
- [ ] Foxglove Omnium: tap **Reply**. Only "Are you going?" shows at first. The
      other questions appear as you answer.
- [ ] WTFNB+ Gravel Explorer has no Reply button. **Go to my profile**, tick "I
      identify as WTFNB+", save, then **Back to the event**. Now you can reply.

- [ ] On Upcoming, tap **Suggest an event**. Fill in a title, date and a note for the
      admins, then **Send to admins**. It's listed as "Waiting for an admin" and
      isn't on Upcoming or Calendar. **Edit** works.
- [ ] On an event, pick someone's name under "Who's going". Their profile opens,
      and **Back to the event** returns you. The link at the top of the event still
      leads to where you were before it.
      Someone who hasn't confirmed any events has "No badges earned yet."

### Wren WTFNB

- [ ] **WTFNB+ is private:** as Morgan, Wren's profile (tap Wren's name on an event) says
      nothing about WTFNB+. As Alex there's a "WTFNB+" badge with a lock, which only admins see.
      Hover or tap it, and it explains that.
      Wren's Profile has just **I identify as WTFNB+**, with no choice to show it.
- [ ] WTFNB+ Gravel Explorer shows the "WTFNB+ only" badge, and Wren can
      reply straight away.

### Nia New (brand-new member)

- [ ] Home page and calendar show events, but no "your status" badges.
- [ ] Reply Going to any ride. The badge appears on the home page.

### Alex Admin

- [ ] **Admin only:** Board Meeting shows with a shield and lock and "Admin only", and
      there's an "Admin only" filter under "Open to". Copy its address, then
      switch to Morgan: it isn't on Upcoming or Calendar, the filter is gone, and
      the address says "Event not found".
- [ ] **Admin** is in the navigation, with **Add event** and four tabs: **To do**,
      **Integrations**, **Reports** and **Organizers**. Other people don't see it. **My events** has no
      **Suggestions** tab for an admin who hasn't suggested anything.
- [ ] **Reviewing a suggestion:** on **To do**, open **Review suggested events** and tap **Review**. It looks like the event's page,
      with **Add to calendar**, **Edit/Add more details** and **Decline…** below. The second opens
      the form, and **Discard changes** goes back. If something needed is missing, it says so instead of
      offering **Add to calendar**. Approve one and decline one: each time, a message at the top of
      **To do** says so, and the list is still open.
- [ ] **The form opens as you go:** a new event first asks only for its kind. The rest opens
      as you answer, and **Add event** appears once everything is open. Less common
      fields, such as an end date or where a ride ends, are behind "Add …" buttons.
- [ ] **Our events first:** on Calendar, on a screen wide enough for titles, a busy day's box shows
      Team Oregon's events before anyone else's. The day's drawer lists them all by time.
- [ ] **Add to a day:** on Calendar, tap a day, then **Add event**. The form has that date filled in, and
      its **Calendar** link goes back to the day. Members who aren't admins don't get the button.
      On a day that's over, it first asks whether you meant a past date.
- [ ] **Same day:** in the form, pick a date that already has an event. A warning under the date lists what's
      on, and you can still save. Make it recurring, and it lists each date that's taken. Reviewing a
      suggestion shows the same warning above **Add to calendar**.
- [ ] **New group ride:** add a title, date, start and end time and a place.
      **Organizer** is required: pick Team Oregon.
      Add a distance with a pace group, pick a lead and sweep, add a route
      link. Save. The event page shows everything, in Oregon time, and the
      lead and sweep are listed as riding.
- [ ] **Distance:** one field, which can stay empty. **Add distance** gives each route its own box, with a
      name, pace groups and route links. Empty the only distance on a saved ride, and its pace groups and
      whoever picked them stay.
- [ ] **Ride without pace groups:** with Team Oregon as organizer, choose a **Lead** and
      **Sweep** for the entire ride. Its page shows both, and **Leads and sweeps**
      changes them. E-bike Social Ride is an example, led by Riley.
- [ ] **Organizers:** **Admin** > **Organizers** lists them with how many events each has.
      Rename one, and its events show the new name. Add one, then delete it. One with
      events can't be deleted, and neither can Team Oregon.
- [ ] **No lead or sweep needed:** tick it under "Lead and sweep" in the event form. The spots go from the
      event's page, nobody can volunteer, and it's never listed as needing a lead. Anyone who was leading
      stays signed up as going, and anyone who had offered sees why it's no longer needed.
- [ ] **One spot each:** in **Leads and sweeps** or **Edit event**, someone who already leads or sweeps
      a group is grayed out for the other spots, with the spot they have. Two leads can still swap groups.
- [ ] **Shield:** admins' and event managers' names have a small shield after them, such as Lee Lead on
      🚀 Rocket Ride. Other members' names don't. The menus for choosing a person show names only.
- [ ] **The way back:** open an event from the calendar, My events, Admin or a team camp, then edit it or
      open a member from it. The link at the top always leads back the way you came.
- [ ] **Past suggestions** in **Admin** > **To do** say which admin answered, and who wrote the message.
- [ ] **Reports:** **Admin** > **Reports** shows how many events there were and who came, this
      year to start with, with percentages. Tap **Filter** to change the dates or which events,
      and the numbers follow. **Clear filters** beside it goes back to this year and all events. With nothing to
      count, **Print PDF** and **Export .csv** are grayed out. What's counted always shows under the dates. **Print PDF** leaves out the menus and has nobody's name. **Export .csv**
      has no names either. **Events** lists every one, even at 0:
      ours first, then everyone else's. Open an event or a member from the lists: **Reports** at the top takes you
      back, with the same filters and the list still open. Under **Members**, **Export .csv with names** is for the club only.
- [ ] **Organizer logos:** edit an organizer and add a logo. It shows in the list and beside their
      name on their events. A dark mode version is
      made from it, with dark parts turned white; you can change or remove it.
      Remove it, and only the name is left. Ask an organizer before adding their logo.
- [ ] **Slack (staging only):** on **Admin** > **Integrations** > **Slack**, tap **Post roundup now**. The test channel gets the
      next seven days and the rides that need a lead or sweep. On a Sunday it's the week ahead,
      Monday to Sunday. Add an event: it's posted.
      Change its time or place: posted, with what it was before. Change only its
      description: nothing is posted. Cancel, restore and delete it: each is posted.
      The day and time of the weekly roundup can be changed there, or switched off. Only the live site posts it by itself.
- [ ] **When recurring events end:** Tuesday No-Drop says "Every Tuesday through" its last date, on its
      card and its page. Cancel the last date, and it says the one before. An event set up for a
      whole year, such as Rocket Ride on staging, only says how often it is.
- [ ] **OBRA tag:** on staging, races from OBRA have an "OBRA" tag, last in the row.
- [ ] **WSBA races:** as an admin, open **Admin** > **Integrations** > **WSBA** and press **Sync now**.
      As Morgan, turn on **Show WSBA races** beside **Filter** on Calendar and go to May 2027: races in Washington
      show, with a "WSBA" tag. Turn it off: they're gone, on Upcoming too. Reply to one: it stays
      even with the switch off. Reload: the switch is as you left it. Races that are clearly on the
      calendar already are under **Left out**, where one can be brought back. Ones that only might
      be the same are under **Possible duplicates**: **Same race** keeps the other one and moves
      replies to it, **Different races** keeps both.
- [ ] **Kinds of run:** as an admin, add or edit a run and choose Road, Trail or Track under "Subtype". Its tag
      says so, such as "Run · Trail", and **Filter** finds it under "Runs". The form for suggesting an event has it too.
- [ ] **Miles or kilometers:** in the event form, switch between **Miles** and **Kilometers** above the distances. Distances and speeds already
      typed in are converted.
- [ ] **Conflicting events:** as Morgan, open Zwift Team Ride and press **Edit reply**. With **Going** chosen, it says it may
      conflict with Rocket Ride. Choose Maybe or Not going, and the warning goes. You can still save either way.
- [ ] **Your events on the calendar:** as Morgan, open the calendar. Events you're going to are filled in, a maybe is
      outlined, ones you lead or sweep have a diamond, and ones you're not going to are gray with a cross. Canceled
      ones are crossed out: a red crossed-out circle on a phone, a crossed-out title on a computer. The key under the
      calendar explains them all, including the ones you haven't replied to. My events' key leaves out Not going and
      Haven't replied.
- [ ] **Suggesting from a day:** as Morgan, open the calendar and tap a day that's still to come. Press **Suggest an
      event**: the form starts on that date. Days that are over don't have the button.
- [ ] **Replying to a series:** open a Tuesday No-Drop and press **Reply**. Choose Going, then **All upcoming dates**, and
      save. Each date now has your reply, except canceled ones. Edit it, press **Choose dates** and change only two. Then
      remove your replies from all of them at once.
- [ ] **Several dates:** add an event and press **Add another date** twice. Choose dates in any order, and save. Each
      date is its own event, and its page links to the others. With more than one date, **Add an end date** and
      **Recurring?** go away. Remove the extra dates with the ×, and they come back.
- [ ] **Event form keeps a draft:** fill in part of a new event, then reload the page. Everything you chose is still
      there. Press **Discard event** and confirm, then add an event again: it starts empty.
- [ ] **Track workouts:** add a run, choose a vibe other than Social, then **Track**, and **Workout** appears. Tick it. Its tag says
      "Run · Track workout", and **Filter** finds it under "Track workout". Choose Social, Road or Trail, and the choice goes.
- [ ] **Recurring filter:** **Filter** > "Recurring", under "More", shows only events that repeat, such as Tuesday No-Drop.
- [ ] **WSBA filter:** with **Show WSBA races** on, **Filter** has a "WSBA" tag beside "OBRA", under "More". Choose
      both: races from either show. Add a discipline: only theirs. Turn the switch off: the tag goes.
- [ ] **No standings from OBRA (staging only):** after a sync, entries such as "Twilight Cyclocross
      Series Results" aren't added beside the race itself.
- [ ] **OBRA races that repeat (staging only):** **Admin** > **Integrations** > **OBRA** lists races with the same
      name on a regular schedule, such as Monday PIR. **Group them**: each one's page now says
      "Every Monday" with the next dates, and members can hide them all at once. **Keep separate**
      stops the suggestion. Both can be undone, under **Grouped** and **Kept separate**. If OBRA adds
      a date later, it asks to **Add to series**.
- [ ] **WSBA races that repeat:** the same is under **WSBA**, such as for Westside MTB and Mason Lake. Weekly ones
      that WSBA lists as such, like Seward Park, are already under **Grouped**, without **Ungroup**.
- [ ] **Highlights:** some cards have a strip across the top, each with its own color and icon:
      "Featured", "Needs a lead" or "Popular". All three are under **Filter**, in "More". "Popular" is the three events with
      the most people going, if at least four are. "Needs a lead" is Team Oregon rides and runs in
      the next 7 days; when another pace group has a lead, it says which one needs one, such as
      "Needs a lead · B group" on Rocket Ride, or "2 or more pace groups". As Alex, **Feature this event** on an event's page adds the strip, and **Stop
      featuring this event** removes it. A canceled or changed event says that instead.
- [ ] **New location, new route:** as Alex, change where a coming ride meets, even just to another place at the same address. Its card has a yellow strip, "New location · was"
      and the old place, for two weeks, and its page says where it is now. Swap its route link for another one: "New route".
      Changed back, the strip goes. An event added in the last hour doesn't say so. Both are under **Filter**, in "Changes".
- [ ] **Add your report:** as Morgan, **My events** > **Past**: events from the last 14 days ask "Did you make it?" on their card.
      **Yes, I was there** opens "How did it go?" right away. Close it, and the card has **Add your report** for later.
      **I couldn't make it** says so on the card.
      While a card has buttons, only its title opens the event. Without them, the whole card does.
- [ ] **Achievements:** **Profile** > **Achievements** shows every badge in one grid:
      the ones you've earned first, in color, then the rest in gray. An event counts only once you open
      it afterwards and tap **Yes, I was there** (or rate it), within 14 days. Saying you'd go, leading
      it or being added by an admin isn't enough. Your member page shows only what you've earned, to everyone.
      WTFNB+ only events count there too. Admin only events don't count for
      anyone.
- [ ] **Lead and sweep badges:** as Lee, there are badges for past rides and runs you've led
      and swept, once you confirm you were there, at 1, 5 and 10 times for each. Leading two groups on one ride counts once.
- [ ] **Praise badges:** six round badges for leads and sweeps, such as Good shepherd and Spiciest lead.
      Each has one holder at a time, the same as its title: whoever the most people praise for it, with
      at least 3 people and a 4.5 star average. A tie goes to the better average. If someone overtakes
      them, it moves. They have their own **Leading and sweeping** section in Achievements and
      on member pages, with the rating and quotes, which only that person and admins see. Only the ones someone holds
      show, never gray ones. Lee has Spiciest lead.
- [ ] **More badges:** Achievements also has All-rounder (a ride, run, race and off-bike
      event), Evergreen (an event in all 12 months, in any year), Hat trick (3 events in one
      week, Monday to Sunday), Happy camper (a team camp, or a ride at one), Carried away (a bikepacking trip) and Bright idea (an event you
      suggested was added to the calendar).
- [ ] **Race results:** as Riley, open Pumpkin Patch CX #1 (or any race from the last 14 days), tap
      **Yes, I was there** or **Add your result**, and choose how you did, once for each category you raced. The top 3 take one tap, and **Finished, 4th or
      lower** opens a list of places. That's the only question you have to answer, and **I didn't race**
      is fine. You can pick your time too, and the event then says something
      like "2nd place in 1:02:45". Achievements then shows badges for finishes, podiums
      (top 3) and wins, and lists your results. The whole team sees results, times and
      DNFs too: under **Team results** on the race's page, and on your member page. Your rating stays anonymous.
- [ ] **Strava link:** after a ride, run or race you were at, paste a link to your Strava activity
      where you rate it or add your result. The event then links to it, for you only. Anything that
      isn't a Strava activity is turned down, and nothing else you filled in is lost.
- [ ] **Search:** on Upcoming, type "mossy". Everything coming up at Mossy Log shows, even months away. Try a
      name, a kind of ride or a day too, such as "gravel" or "january 9". "Coffee" finds
      everything with a café stop. **Filter** narrows what's found. Open
      an event, and **Search results** goes back to the search. On Calendar, search finds past events too.
- [ ] **Your suggestions:** they have their own tab, **Suggestions**, on My events. It says **New** when an
      admin has answered one, until you open it.
- [ ] **New events on the calendar:** add an event a few months ahead as an admin. As Morgan, **Calendar** in the
      navigation says "New", until you open it. Opening Upcoming doesn't clear it. Open it: a line under the month names the months with new events, and the
      day itself says "New", as do those months when you tap the month's name. Open the event: the marks go.
      Any others go by themselves the next time you use the app after an hour away.
      Before that, **Filter** > "New", under "Changes", shows only the events marked new.
- [ ] **My events as a calendar:** as Morgan, open My events and tap **Calendar**. Only your own upcoming
      events are marked. Tap a day to see them, open one, and the way back returns to that day. **List**
      goes back to the list.
- [ ] **Jump to a month:** on Calendar, tap the month's name. Change the year with the arrows, then tap a
      month to go there, or **Go to today** to come back. My events' calendar has the same, from this month to the last one you have plans in.
- [ ] **Hide an event:** as Morgan, open Winter Social and tap **Hide this event** at the bottom. It
      leaves Upcoming and Calendar, and both say how many events are hidden, with **See them**.
      On Tuesday No-Drop, choose **Hide every date**. **Show it again** on the event's page
      brings it back. Nobody else sees any change, and events you're going to can't be hidden.
- [ ] **Navigation:** at the bottom of the screen on a phone, at the top on a
      computer. The page you're on is marked.
- [ ] **Dark mode:** text is readable everywhere, and nothing disappears.
- [ ] **Sign out**, at the top of Profile, returns to the sign-in page.

### Notes

Write what happened, who you were testing as, and on which device.

-
-
-

---

## Round 2: full (after the admin pages)

Added in build step 25: members and invites, reports, check-ins and ratings, calendar
feeds and emails.
