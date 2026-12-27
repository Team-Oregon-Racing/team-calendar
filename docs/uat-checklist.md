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
      sweep. **Edit event** beside it is for everything else.
- [ ] **Photo:** on Profile, tap **Add a photo** and pick any picture that isn't of
      a real person. It shows on Profile and beside Lee's name under "Who's going"
      on 🚀 Rocket Ride. **Change photo** swaps it, and **Remove photo**
      brings the initials back.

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
      the 45 mi distance. The Café 45
      pace group appears to choose. Save.
- [ ] Switch to 25 mi. The pace group choice disappears. Save.
- [ ] Winter Social: pick Not going and save. The counts change. Rides and races offer
      Not going too.
- [ ] Zwift Team Ride shows a "Zwift" label with a screen icon, and a "Join on Zwift" link.
- [ ] Tuesday No-Drop says "Repeats: Every Tuesday" with links to the next dates.
      Reply to one date: the other dates stay unanswered.
- [ ] WTFNB+ Gravel Explorer shows where it rides, when and where to meet and
      roll out, and where it ends. Each address opens a map.
- [ ] Cards say "Team Oregon only" when an event is just for the team. Events open to
      the community, such as Saturday Coffee Ride, have no tag for it.
- [ ] Thursday Hill Repeats is marked Canceled, and so is one Tuesday No-Drop. You
      can't reply to them. On the calendar they have a red tint.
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
      isn't on Upcoming or Calendar. **Change it** works.
- [ ] On an event, pick someone's name under "Who's going". Their profile opens,
      and **Back to the event** returns you.

### Wren WTFNB

- [ ] **WTFNB+ is private:** as Morgan, Wren's profile (tap Wren's name on an event) says
      nothing about WTFNB+. As Alex it says "WTFNB+ · only admins see this". As Wren, on
      Profile, tick **Show it on my profile** and save: now Morgan sees it too.
- [ ] WTFNB+ Gravel Explorer shows the "WTFNB+ only" badge, and Wren can
      reply straight away.

### Nia New (brand-new member)

- [ ] Home page and calendar show events, but no "your status" badges.
- [ ] Reply Going to any ride. The badge appears on the home page.

### Alex Admin

- [ ] **Admins only:** Board Meeting shows with a shield and lock and "Admins only", and
      there's an "Admins only" filter under "Open to". Copy its address, then
      switch to Morgan: it isn't on Upcoming or Calendar, the filter is gone, and
      the address says "Event not found".
- [ ] **Admin** is in the navigation, with **Add event** and four tabs: **To do**,
      **Suggestions**, **OBRA sync** and **Organizers**. Other people don't see it.
- [ ] **The form opens as you go:** a new event first asks only for its kind. The rest opens
      as you answer, and **Add event** appears once everything is open. Less common
      fields, such as an end date or a map link, are behind "Add …" buttons.
- [ ] **New group ride:** add a title, date, start and end time and a place.
      **Organizer** is required: pick Team Oregon.
      Add a distance with a pace group, pick a lead and sweep, add a route
      link. Save. The event page shows everything, in Oregon time, and the
      lead and sweep are listed as riding.
- [ ] **Ride without pace groups:** with Team Oregon as organizer, choose a **Lead** and
      **Sweep** for the entire ride. Its page shows both, and **Leads and sweeps**
      changes them. E-bike Social Ride is an example, led by Riley.
- [ ] **Organizers:** **Admin** > **Organizers** lists them with how many events each has.
      Rename one, and its events show the new name. Add one, then delete it. One with
      events can't be deleted, and neither can Team Oregon.
- [ ] **Organizer logos:** edit an organizer and add a logo. It shows in the list and beside their
      name on their events. A dark mode version is
      made from it, with dark parts turned white; you can change or remove it.
      Remove it, and only the name is left. Ask an organizer before adding their logo.
- [ ] **Slack (staging only):** on **Admin**, tap **Post roundup now**. The test channel gets the
      next seven days and the rides that need a lead or sweep. Add an event: it's posted.
      Change its time or place: posted, with what it was before. Change only its
      description: nothing is posted. Cancel, restore and delete it: each is posted.
- [ ] **Highlights:** in the strip at the top, tap **About this prototype**. The page says what the
      calendar does and what to try, and **Test as** there switches person. On staging, it's
      also the first page someone new sees.
- [ ] **Missing answers:** edit an event, clear the title and date, and save. They
      turn red with a message beneath each, and the page goes to the first one. Each
      message goes away once you answer. Where a field has help text, the message takes its
      place until then. Every form in the app does the same.
- [ ] **Café stop:** on an in-person ride, the "Café stop" box is in Where, above the map link. Switch on "This
      ride stops at a café". Saving asks for the location, unless you tick "Location TBD". The ride has a "☕ w/Café stop" tag, and its page says where the stop is, or TBD.
- [ ] **Organizer "Add new…":** type a new organizer. It's in the menu next time.
      Typing an existing one with different capitals doesn't make a copy.
- [ ] **Edit:** on the event page, **Edit event**. Change the time and rename
      the distance. Save. Replies already made stay in place.
- [ ] **New race over two days:** add a registration link and two categories,
      one on each day. The event page lists them by day.
- [ ] **Discipline and subtype:** a ride or race asks for both. Pick "None of these" if no
      subtype fits. Race formats, such as Criterium or Short track, are only for races and
      skills clinics, so a Track ride has no subtype question.
- [ ] **Vibe:** a ride or run asks for Social, Spicy, Extra spicy or Mixed, and **No-drop** is
      its own switch, so a spicy ride can be no-drop. All show as tags and filters.
- [ ] **Mixed:** needs at least two pace groups, each with its own vibe. Sunday Mountain
      Ride is an example: its Climbers are spicy.
- [ ] **Group run:** pick Group run. It has no discipline, and pace groups take a pace such as
      8:30. Not-So-Secret Run Club is an example. As Morgan, reply and pick a pace group.
- [ ] **Leads for a series:** on a recurring ride by Team Oregon, choose "Different for each
      date". After saving, choose people date by date. **Use these for every date** copies
      the first one down. Later, **Leads and sweeps** on the event has "Choose for every
      date instead".
- [ ] **Duplicate:** on an event, **Duplicate**. Everything is filled in except the date and the
      leads and sweeps. Pick a date and save. The first event hasn't changed.
- [ ] **Links:** add a Strava event link and a Ride with GPS event link. Both are on the event's
      page. Under **Admin** > **Organizers**, add an organizer's Ride with GPS club page: it
      shows with their name on their events.
- [ ] **New skills clinic:** pick Skills clinic, any discipline and an organizer. It starts
      on **Open to the community**. The card says "Skills clinic", with no "Open to" tag.
- [ ] **New recurring ride:** add a date, turn on **Recurring?** and pick a last
      date. The dates are listed; tap one to skip it. Save. Each date is its own
      event on the calendar, without the skipped one.
- [ ] **Times:** save a ride with only a roll-out time. Its page says "Roll out"
      and the time. Edit it to **Time TBD**: cards and the page say "Time TBD".
- [ ] **Edit one date** of it, with "Only this date". The others don't change.
- [ ] **Edit with "This and the later dates":** change the time. Later dates change,
      earlier ones don't, and a lead you set on one date stays there.
- [ ] **Add another date** at the bottom of the edit page adds one more.
- [ ] **Cancel** and **Delete** also offer one date, or that and the later ones.
- [ ] **Virtual event:** choose Virtual. Place fields swap for platform and join link.
- [ ] **WTFNB+ only:** tick it. The lead and sweep menus only list WTFNB+ members.
- [ ] **Speeds and distances in km:** set Alex to km on Profile. The form
      asks for km and km/h, and members in miles still see miles.
- [ ] **Cancel event…** then confirm. It stays on the calendar marked
      Canceled, and replies are closed. **Restore event** brings it back.
- [ ] **Delete event…** then confirm on a test event. It's gone, with its replies.
- [ ] Switch to Morgan. No **Admin** or **Edit event**, and /admin and
      /admin/events/new say "not found".

- [ ] **Team camp:** on Team Camp, **Add to the schedule**. The date and place are filled
      in. Save, and it's on the camp's page. An event you already have can join from
      **Edit event**: switch on "Part of a team camp?" and choose the camp. In **Add
      event** the switch starts off.
- [ ] **Cancel** Team Camp: everything on its schedule is canceled too. **Restore event**
      brings it all back.
- [ ] **New events:** this takes two devices. On one, as Morgan, open **My events**. On the
      other, as Alex, add an event for next week. Back on Morgan's, open **Profile**:
      **Upcoming** and **Calendar** say "New". Open Upcoming and both markers go away.
- [ ] **Badge:** the red number on **Admin** in the navigation is how many things need an
      admin: open lead and sweep spots, suggested events and OBRA races to review. Deal
      with one and the number goes down. Morgan has no Admin and no number.
- [ ] **Suggested events:** the **To do** tab says how many are waiting; the sample ones are
      Bakery Loop and Stretch and Strength (a weekly one).
      Open one, change something, then **Add to calendar**. Suggest another as
      Morgan and decline it with a message. Morgan sees both answers under
      **My events**, **your suggestions**.

### OBRA races (as Alex Admin)

- [ ] **Admin**, **OBRA sync**, **Sync now**. It says how many races were
      added. Press it again: 0 added.
- [ ] On the calendar, open a month in next year's season. OBRA's races are
      there, marked "All day", with city and discipline.
- [ ] Open a race, **Edit event**. Add a start time and a description, change
      the title, save. **Sync now** again: your changes are still there.
- [ ] **Edit event** again. The From OBRA box lists Title. **Reset to OBRA
      default** puts OBRA's title back, and keeps your time and description.
- [ ] Add a race by hand on the same day as an OBRA race, with nearly the same
      name. On the **OBRA sync** tab it shows under **Possible duplicates**, next to
      OBRA's version, with the differences in bold.
- [ ] **Keep mine** leaves one event, with your details.
- [ ] Do it again with another race and reply to your event first. **Keep
      OBRA's** asks you to confirm, then leaves OBRA's race with your reply.
- [ ] Once more, with **Keep both**. Both events stay, and the pair moves to
      **Kept both**. **Review again** brings the choice back.
- [ ] Delete an OBRA race, then **Sync now**. It stays away. **Bring back**
      and **Sync now** returns it.
- [ ] Switch to Morgan. /admin/obra says "not found".

### My events (any person)

- [ ] Tap **My events**. Only events this person replied to,
      leads or sweeps are listed. "Not going" replies are left out.
- [ ] Reply Going to another event, then come back. It's on the list.

### Profile (any person)

- [ ] Add a Slack profile link and save. **See your profile** shows "Your Slack profile". A link to another site is refused.
- [ ] **Your details**, **Calendar links** and **Appearance** are tabs. Refresh the
      page: the same tab stays open.
- [ ] Tap **Copy** on a calendar link. It says "Copied", or highlights the
      link so you can copy it yourself.
- [ ] Tap **Reset links…**, then **Keep my links**. Nothing changes.
- [ ] Tap **Reset links…**, then **Reset links**. Both links change.
- [ ] Change the name, switch to kilometres and save. Event pages show km
      and km/h, and the new name shows on rosters. Switch back afterwards.
- [ ] Choose **Dark**, then **Light**, then **Match this device**. The
      page changes straight away, and the choice is kept after a refresh.

### Calendars (any person)

While Vercel's protection is on, calendar apps can't reach staging, so
subscribing from staging won't work yet (it will on the real site). On
staging, check the files instead:

- [ ] On an event page, under **Add to calendar**, tap **Google Calendar**.
      Google opens a new event with the title, time, place and notes filled
      in. Don't save it if you don't want it.
- [ ] Tap **Apple Calendar, Outlook or other (.ics file)**. Your phone
      offers to add the event to its calendar, at the right time.
- [ ] On **Profile**, open the "Only my events" link in the browser. It
      downloads or shows a calendar file with only this person's events.
- [ ] After **Reset links…**, the old link says "Calendar not found".

### Volunteering, and after an event

Ratings close 14 days after an event. If last week's 🚀 Rocket Ride is older than that, ask
Claude to refresh the sample events.

- [ ] As Morgan on the coming 🚀 Rocket Ride, tap **Volunteer to lead or sweep** under the B
      group, choose Sweep and send. The page and My events say it's waiting. **Take it back** removes it.
- [ ] As Alex, **Admin** lists spots without volunteers under "Needs a lead or sweep", and the
      rest under "Volunteers to approve", where everyone who wants the same spot is together. Both start
      closed; tap a title to open one. The first list also has Team Oregon rides and runs in the
      next two weeks that have no lead yet.
      The **Suggestions** tab shows how many are waiting. **Decline** Riley with a message, and
      **Approve** Morgan. **Choose a lead** or **Choose a sweep** only shows once a spot has no
      volunteers waiting. **Leads and sweeps** on the event's page works the same way: it counts the
      spots with volunteers, and has **Approve** and **Decline** for them. So does an empty
      spot on the page itself: admins see **Review volunteers** or **Choose**. Morgan is now the sweep and signed up as going. Riley sees the
      message on the event and in My events.
- [ ] As Morgan, **My events > Past** has last week's 🚀 Rocket Ride. Open it: it says the event
      is over. Tap **Yes, rate it**, give stars and 🌶️, and rate Lee. The average includes yours.
- [ ] Add a private note. As Alex, open the same event: the note isn't there. Alex sees the
      comments, but no names.
- [ ] As someone who hasn't rated, tap **I couldn't make it**. You leave the list of who was
      going, and no rating is asked for. **I was there after all** changes it back.
- [ ] **My events > Past** has a link to the calendar, to find events you never replied to.
- [ ] As someone who never replied, say you were there or rate it: you show under "Also there".
- [ ] Two admins at once: use two devices, or a normal and a private browser window, one as Alex and
      one as Lee. Open the same event with **Edit event** in one, then in the other.
      The second sees who is editing and can't get in. When the first leaves, the second is told
      within 15 seconds and can edit.
- [ ] As Alex, open a past event and tap **Edit event**: only the title, description and links can
      change. **Leads and sweeps** corrects who really led. There's no way to cancel or delete it.
- [ ] As Alex, open a past event and tap **Add attendees**. Tick a member and save: they show under
      "Also there", and the event is in their **My events > Past**. Untick them to take them off.
      Someone who said they couldn't make it isn't offered.
- [ ] Once you've rated, there's no **I couldn't make it** button: a rating says you were there.
- [ ] On an event more than 14 days old, only your private note can still be changed.
- [ ] As Lee, open your own profile (**Profile**, then **See your profile**). Your ratings and
      feedback are there, without names. As Morgan, Lee's profile shows only the title.
- [ ] Lee's name on 🚀 Rocket Ride says "🌶️ Spiciest". It takes 3 people praising the same
      thing, and 4.5 stars or more on average, to earn a title. It shows only on rides it fits.

### Every person, on phone and computer

- [ ] **Calendar:** today is circled. Moving to next month and back works.
      Tapping a day opens its events in a drawer. The X, tapping outside it
      and Escape on a computer all close it.
- [ ] **Filters:** tap **Filter by** on the home page and the calendar, then
      **Race**. Only races show, and the button says "Filter by (1)".
      **Clear filters** clears it. The choices use the same words as the labels
      on the event cards, and every discipline is listed.
- [ ] **Canceled and rescheduled:** Thursday Hill Repeats has a red "Canceled" strip and a
      crossed-out title. As Alex, move an event that's more than an hour old to another
      day: its card and page say "Rescheduled · was …" for two weeks. Both are filters.
- [ ] **New on cards:** as Alex, add an event. As Morgan, who has opened Upcoming before, its
      card says "New" until Morgan opens it.
- [ ] **Recurring events** say so on their cards, such as "Every Tuesday" on Tuesday No-Drop.
- [ ] **Further ahead:** the end of Upcoming says how far it goes, and **Show two more
      months** adds to it when there are later events. Filters stay on.
- [ ] **Your suggestions:** as someone who suggested an event, My events has a "Your
      suggestions" card at the top. After Alex answers, it says "New answer" and My events has a "New" badge.
- [ ] **Sample links** (staging only): on Foxglove Omnium, tap **Register on the race website**. A drawer
      explains it's a sample link.
- [ ] **No matches:** pick **Race** and **No-drop** together, on the home page and
      the calendar. A message says nothing matches and names both filters.
      **Clear filters** brings the events back.
- [ ] **Highlights:** as Nia, up to three events are at the top of Upcoming, labeled "Featured",
      "Needs a lead" or "Popular". The same labels are on their cards and under **Filter by**.
      "Popular" is the three events with the most people going, if at least four are. "Needs a
      lead" is Team Oregon rides and runs in the next 7 days. Events you've replied to or hidden
      are left out. As Alex, **Feature** on an event's page adds one, and **Stop featuring** removes it.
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
