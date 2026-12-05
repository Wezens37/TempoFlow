# Personal Mobility upgrade — demo addendum

Show the live journey planner, save two public landmarks as favorites, set a recurring commute and open it again. Add a local pothole report and show how nearby reports are listed in route comparisons; a similar-duration alternative may be preferred without inventing delays. Demonstrate the equal-time message and latest feasible departure. Only if you complete the cloud setup and verify real delivery, demonstrate a received daily notification. The Ridge model predicts traffic counts; TomTom supplies route estimates and the planner applies transparent optimization.

# Expository video — approximately 2 minutes

Record actual interactions in the running website. The included silent visual walkthrough uses screenshots of the running UI; add your own narration and live interaction to satisfy the demonstration requirement. Use this as a guide, not a claim of your own unaided work. Disclose AI assistance according to contest rules.

**0:00–0:18 — Problem and innovation** (opening / departure dashboard)
Every morning and afternoon, many people travel at the same time. School arrival, work shifts and busy travel periods can concentrate demand. TempoFlow explores a different question from ordinary navigation: when should people leave, and how might small shifts in departure times affect a community bottleneck?

**0:18–0:42 — Resident workflow** (change commute scenario, desired arrival, and preferred departure)
Choose a historical corridor and enter your earliest departure, preferred departure and deadline. The planner combines historical traffic counts or model estimates with adjustable trip-time assumptions. It compares candidate times, checks the arrival buffer, and shows four explicit objectives: shortest commute, closest usual time, latest feasible departure, and a compromise within two minutes of the shortest commute. The usual departure is a comparison point, not a hidden time penalty. If no option meets the deadline, it says so. Holiday and school presets are hypothetical scenarios, not live predictions.

**0:42–1:08 — Real data and ML** (Traffic Intelligence and AI Lab, run inference)
Our dataset contains 72 real fifteen-minute traffic counts from four Bay Area intersections. We use the first two observations to calibrate each session, then train on the remaining supported bins at three regional sites. Four features capture time, period and initial demand. Six configurations of ridge regression, random forest and gradient boosting were compared with location-grouped cross-validation. Ridge regression was selected and its weights run directly in the browser. Try changing these two counts to see new predictions.

**1:08–1:24 — Results** (show metrics)
At the held-out Cupertino location, the mean absolute error is 100.8 vehicles per fifteen minutes versus 137.8 for a constant baseline, a 26.9 percent reduction. Eight of twelve estimates fall within twenty percent of their observed value. The sample is small; these are count predictions, not travel-time accuracy.

**1:24–1:48 — City simulator** (select Mary Avenue, compare policies, play queue replay)
City staff can compare five policies on the same demand profile, including staggered schedules, reducing car trips, and hypothetical capacity changes. The optimizer recommends an operational option while accounting for schedule displacement. The animated queues show the modeled differences over time. Time and idling-emissions equivalents use explicit assumptions, not measured city benefits.

**1:48–2:05 — Feasibility and next steps**
TempoFlow runs without paid APIs or tracking individual residents. A real pilot would require multiple weeks of observed speed, travel time and calendar information, followed by independent evaluation. Our goal is to make smarter timing decisions possible for individuals and make community mobility planning more transparent.

### Optional live traffic demonstration (after verifying your key)
Open Live journey planner. Search for two public landmarks and select the correct search results. Click Compare routes now, then optionally enable traffic colors and refresh speeds/incidents. Choose a future Pacific-time date and a flexible time window. Compare the four departure strategies and explain the buffer. Say: “TomTom provides traffic-aware route estimates. TempoFlow compares the candidate times against your arrival deadline. The independently trained Ridge model predicts historical traffic counts, not live travel times; the City Simulator explores hypothetical interventions.” Do not narrate a failed or mock response as live data.
