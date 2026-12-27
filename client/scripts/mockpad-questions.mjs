// MockPad's own system design prompts. They are not from QBank or any company, and
// the app marks them as MockPad's. export-questions.mjs writes them beside QBank's.
export const MOCKPAD_QUESTIONS = [
  {
    id: 'mockpad-clinic-reminders',
    title: 'Clinic appointment reminders',
    difficulty: 'medium',
    topics: ['scheduling', 'messaging'],
    prompt: `Design a service that reminds patients about clinic appointments by text message or email.

Clinics add, move and cancel appointments in their own booking software, which calls your API. Patients get one reminder the day before and one two hours before, and can reply to confirm or cancel.

Scale: 4,000 clinics, 600,000 appointments a day, most of them between 8:00 and 18:00 local time in several time zones.

The clinics care about two things most: a patient never gets the same reminder twice, and a cancelled appointment never triggers one.`,
    followUps: [
      'The text message provider is down for 40 minutes at 7:30 in the morning. What happens to the reminders due in that time?',
      'Clinics can now choose their own reminder times. What changes in your design?',
      'A clinic says a patient never got a reminder. How would you find out what happened?',
    ],
    approach: 'Store appointments, and store each reminder as its own row with a due time and a state. Workers claim due rows in small batches with a lease, check the appointment is still valid just before sending, and pass the provider an idempotency key made from the appointment, its version and the reminder kind. Moving an appointment replaces its unsent reminders in the same transaction. Replies come in through a webhook that is safe to receive twice.',
    lookFor: [
      'Works out the peak: 1.2 million reminders a day, bunched into a few hours, so hundreds a second rather than 14',
      'Handles a move or cancel that arrives while the reminder is being sent',
      'Is honest that exactly-once delivery depends on the provider, and says which way it fails',
      'Keeps clinic time zones and clock changes correct',
      'Drops or shortens a reminder that is too late to be useful',
    ],
    pitfalls: ['Scanning every appointment once a minute', 'Putting a message on a queue a day early with no way to cancel it', 'Retrying with no limit and sending reminders after the visit'],
  },
  {
    id: 'mockpad-school-scores',
    title: 'Live scores for school sports',
    difficulty: 'medium',
    topics: ['fan-out', 'caching'],
    prompt: `Design live scores for school sports.

A volunteer at each match taps score changes into a phone app. Families and friends follow a match on a web page and see each change within a few seconds. After the match the full timeline stays available.

Scale: up to 9,000 matches at once on a Saturday morning. A normal match has about 60 followers; a final can have 200,000. Volunteers are often on weak phone signal.

The volunteer must be able to undo a mistake.`,
    followUps: [
      'Two volunteers are scoring the same match and disagree. What do followers see?',
      'One final suddenly has 200,000 followers. Which part of your design feels it first?',
      'Followers now want a push notification for each goal. What do you add?',
    ],
    approach: 'Record score changes as an ordered list of events per match, each with an id made on the phone so retries are harmless. The phone keeps unsent events and shows them as pending. The current score is worked out from the events, with undo as another event. Followers get a small snapshot plus later events, either by server-sent events through a fan-out layer or by polling a file cached for one or two seconds at the edge. Polling is a good answer here because the delay allowed is a few seconds.',
    lookFor: [
      'Notices that most matches are tiny and a few are huge, and designs for both',
      'Compares polling a cached file with keeping connections open, using the numbers',
      'Lets the volunteer keep scoring offline and sends events in order later',
      'Treats undo as a new event, so followers and the timeline agree',
      'Says how a follower who reconnects catches up',
    ],
    pitfalls: ['Storing only the latest score, so undo and timeline are impossible', 'One database read per follower per refresh', 'Trusting the order in which events arrive'],
  },
  {
    id: 'mockpad-receipt-inbox',
    title: 'Receipt inbox for a small business',
    difficulty: 'medium',
    topics: ['file-upload', 'pipelines'],
    prompt: `Design a receipt inbox. Staff photograph receipts or forward them by email. The system reads the shop, date, total and tax, matches each receipt to a card payment, and asks a person when it is not sure.

Reading a photo uses an outside service that takes 2 to 20 seconds, costs money per page, and sometimes fails.

Scale: 50,000 businesses, 2 million receipts a month, with a rush in the last three days of each month. Receipts must be kept for seven years.`,
    followUps: [
      'The same receipt arrives as a photo and as a forwarded email. How do you notice?',
      'The outside service doubles its price. What can you change without hurting the results?',
      'A business wants all its data deleted, but the law says keep it. How does your design help you answer?',
    ],
    approach: 'Upload the file straight to object storage, then record a receipt with a clear state: received, reading, needs review, matched. A queue feeds workers that call the reading service with a limit per business and overall, saving the raw result so later steps can be rerun without paying again. Matching compares amount, date and shop with card payments and gives a score; low scores go to a person. A hash of the file catches exact copies, and the extracted fields catch likely ones.',
    lookFor: [
      'Tells the user at once that the receipt is safe, and does the slow work later',
      'Makes each step safe to run twice, since the paid step costs money',
      'Keeps one busy business from holding up the rest at month end',
      'Works out storage for seven years and moves old files somewhere cheaper',
      'Keeps the original beside what was read, and records who corrected it',
    ],
    pitfalls: ['Calling the reading service inside the upload request', 'No visible state when a receipt gets stuck', 'Matching automatically with no way to undo'],
  },
  {
    id: 'mockpad-bike-docks',
    title: 'City bike dock map',
    difficulty: 'medium',
    topics: ['geospatial', 'ingestion'],
    prompt: `Design the service behind a city bike map. The app shows docks near the rider with the number of bikes and free spaces, and lets a rider hold a bike for five minutes.

Each dock reports when a bike leaves or arrives, and sends a check-in every 30 seconds. Reports can be late, repeated or out of order.

Scale: 12 cities, 6,000 docks, 150,000 bikes, 2 million map opens a day with sharp peaks before and after work.`,
    followUps: [
      'A dock has not reported for ten minutes. What does the rider see?',
      'Two riders try to hold the last bike at the same moment. Walk through what happens.',
      'The city wants a prediction of whether a bike will still be there in ten minutes. What data have you kept?',
    ],
    approach: 'Docks send events with their own sequence numbers; an ingest service drops repeats and old ones and updates the latest state of each dock. With 6,000 docks the whole state fits in memory, so nearby search can be a simple grid or a scan per city, copied to each server. Holds need one owner of the truth: a conditional write on the dock or bike with an expiry time, separate from the counts shown on the map. Raw events go to cheap storage for later use.',
    lookFor: [
      'Works out that 6,000 docks is small: about 200 check-ins a second and state that fits in memory',
      'Separates the map, which can be a few seconds old, from holds, which cannot be wrong',
      'Deals with late and repeated reports',
      'Shows how old the data is instead of a wrong number',
      'Releases holds on time even if a server restarts',
    ],
    pitfalls: ['Adding a geospatial cluster for a few thousand points', 'Counting bikes by adding and subtracting events, with no way to correct drift', 'Letting the cache decide who gets the last bike'],
  },
  {
    id: 'mockpad-feature-switches',
    title: 'Feature switch service',
    difficulty: 'hard',
    topics: ['configuration', 'reliability'],
    prompt: `Design a service that lets product teams turn features on and off without a release. A switch can be on for everyone, for a list of customers, or for a percentage of users.

Applications check switches many times in each request, so a check has to take well under a millisecond. A change should reach every server within 10 seconds. If your service is down, applications must carry on.

Scale: 400 applications, 30,000 running servers, 20,000 switches, around 2,000 changes a day.`,
    followUps: [
      'Someone turns on a broken feature for everyone. How fast can it be undone, and who can see what happened?',
      'A user must see the same version on their phone and laptop. What does the percentage depend on?',
      'A server starts while your service is down. What does it do?',
    ],
    approach: 'Check switches inside the application with a small library that holds the rules in memory. Changes are written to a database with a version, published as a file per application, and picked up by polling or a stream; at 30,000 servers a poll every five seconds is 6,000 requests a second for a tiny cached file. Percentages use a hash of the switch name and user id, so a user stays in the same group. The library keeps the last good file on disk and every check has a default in the code.',
    lookFor: [
      'Moves the check into the application instead of a network call each time',
      'Works out the refresh traffic and shows it is cheap to cache',
      'Has an answer for every kind of failure: stale rules, no rules, bad rules',
      'Keeps percentages stable per user and independent between switches',
      'Includes who changed what, review for risky changes, and undo',
    ],
    pitfalls: ['A remote call for each check', 'Choosing users at random on each request', 'Making the switch service something every application needs in order to start'],
  },
  {
    id: 'mockpad-parcel-lockers',
    title: 'Parcel locker network',
    difficulty: 'hard',
    topics: ['reservations', 'offline'],
    prompt: `Design the system behind parcel lockers in apartment buildings and shops. A courier scans a parcel, a door of the right size opens, and the person it is for gets a code. They type the code at the locker to collect it.

Online shops ask your API for a space before they send a parcel. Lockers sometimes lose their connection for hours, and people must still be able to collect.

Scale: 15,000 locker sites with 60 doors each, 500,000 parcels a day, and four times that in December. Parcels stay for three days on average.`,
    followUps: [
      'A courier arrives with a parcel that has a space, but every door is full. How could that happen, and what now?',
      'A site has been offline for five hours. Which actions still work there, and which do not?',
      'Someone reports that the code opened an empty door. What would you look at?',
    ],
    approach: 'Reserve capacity by site, size and day rather than a specific door, with some space held back because people collect late. The locker itself chooses the door and records each action in a local log that it sends when it is connected again. For offline collection the locker needs to check codes alone, so send it hashed codes ahead of time, or sign codes with a key it holds. The central system treats the locker as the truth about its doors, and the reservation service as the truth about promises.',
    lookFor: [
      'Checks the numbers: 900,000 doors against 500,000 parcels a day staying three days does not fit, so says so and asks',
      'Decides which side is right about what when a site reconnects',
      'Makes collection work offline without making codes easy to guess',
      'Treats reservations as capacity over days, not single doors',
      'Covers the parcel nobody collects',
    ],
    pitfalls: ['Assuming the locker is always connected', 'Reserving a door days ahead', 'Short codes with no limit on wrong tries'],
  },
]
