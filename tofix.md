Fix Expo/Laravel issues in DXF Viewer.

Run:
Remove-Item -Recurse -Force .expo
npx expo start --clear

Tasks:
1. DXF Viewer: add manual layer input for strand length.
2. Pole name edit is not saving to database. Fix save/update flow.
3. Pole should not use local storage. Same behavior as equipments.
4. Fix reading/parsing bug:
   - "Q" becomes 0
   - "L" becomes "T"
5. Check CAD conversion. Output layout/PDF slicing is inconsistent and not matching original format.
6. Pole export/upload issue:
   - Excel export shows 64 total
   - backend upload only becomes 16
   - investigate mismatch in count/parsing
7. Spans are not submitting. Fix submit flow to backend.
8. Laravel backend:
   - support generating map X and Y if coordinates are missing
   - so user can add span even without existing coordinates

Requirements:
- trace root cause, not patch only
- keep existing UI/flow unless needed
- add validation and error logs for parse/save/upload/submit
- confirm DB save for pole edits
- confirm no local storage for poles
- confirm counts are consistent from export -> upload -> backend
- confirm spans submit successfully
- confirm generated X/Y works for missing coordinates

Return:
- root cause per issue
- files changed
- exact fix made
- test steps