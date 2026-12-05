# Model card — conditional 15-minute traffic-count regression

**Purpose:** estimate bins 3–8 of an AM or PM traffic count session given its first two observed bins. Not a travel-time, traffic speed, live congestion or holiday model.

**Data:** 72 historical vehicle count observations from eight sessions at four Bay Area intersections, manually transcribed from two public traffic studies. Three regional sites (2019) train the model; Cupertino Stevens Creek/Mary (October 7, 2025) is reserved for testing. Two initial bins per session provide calibration, yielding 36 supervised regional targets and 12 in-range local test targets. Eight later local targets are separately evaluated outside the model's supported window. See data/SOURCES.md.

**Features:** interval index, binary AM/PM, log(1 + initial count mean), relative change between first two counts. The model learns count divided by the initial mean; inference rescales and clips negative predictions. No future count features.

**Selection:** six configurations of ridge regression, random forest and gradient boosting; leave-one-location-out CV on three regional sites; lowest validation MAE selects Ridge alpha=1. CV MAE 38.13 vehicles/15 min. Baseline uses the first two bins' mean for every later bin.

| Local test (12 targets) | Model | Baseline |
|---|---:|---:|
| MAE (veh/15 min) | 100.80 | 137.83 |
| RMSE | 127.60 | 192.44 |
| R² | 0.131 | -0.976 |
| Within ±20% | 66.7% (8/12) | 50% (6/12) |

MAE improvement: 26.9%. The 66.7% is a tolerance-based regression metric, not classification accuracy. The small test set and low R² do not support a production performance claim. Eight out-of-window targets had MAE 180.63; extrapolation is disabled in the application. The included JavaScript matches Python predictions for all supported test targets.

**Limitations:** eight sessions, two studies, different years and sites; nonrepresentative sampling; no speed/travel time, weather, holiday or school-calendar labels; no forecast calibration uncertainty. Traffic count is throughput, not necessarily true arrival demand. The departure formula and queue simulation are independent, explicitly hypothetical models, not learned ETAs. No measured intervention effect. Real-world pilot requires additional data and privacy review.
