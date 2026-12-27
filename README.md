# First foods

A web page for tracking a baby's first solid foods. It keeps a log of meals, suggests what to try next, and can be shared by a family. The food guide covers 65 foods and leans Indian: ragi, idli, moong dal, bottle gourd and drumstick leaves sit alongside avocado, salmon and egg.

![The Today screen, food guide and a food's page, shown with invented meals](docs/screenshot.png)

## Please read this first

This is a parent's side project, not medical advice. The serving, choking and allergen notes were drafted with AI help and **have not been reviewed by a doctor or dietitian**. The page links the WHO, ESPGHAN and NHS guidance it draws on. Ask your own doctor before starting solids, and before giving allergens if your baby has eczema or a known allergy.

## What it does

- Logs meals with the amount, texture, any reaction and notes. One entry can cover several days.
- Suggests one new food at a time, then waits 3 days after a common allergen or 2 days after anything else. If a reaction appears, there is only one new food to suspect.
- Pauses a food after a reaction, along with others that share its allergen, until you mark it as cleared by a doctor.
- Shows how to serve each food at 6, 9 and 12 months, with choking notes.
- Works in light and dark mode, with large text and with a keyboard.

The emergency advice gives 112, India's emergency number. Change `EMERGENCY` in `index.html` if you live elsewhere.

## Try it

Download the code and open `index.html` in a browser. There is nothing to install. The log is saved in that browser only, so use **Log > Download backup** now and then.

To pre-fill the setup screen, copy `my-data.example.js` to `my-data.js` and edit it.

## Share it with your family

Sharing uses Firebase, with Google sign-in and a list of allowed email addresses. You need [Node.js](https://nodejs.org) and your own Firebase project.

1. In the [Firebase console](https://console.firebase.google.com), create a project and register a web app in it.
2. Create a Firestore database in production mode. Its location can't be changed later. `firebase.json` says `asia-south1` (Mumbai), so edit that line if you choose another.
3. Under Authentication, turn on Google as a sign-in method.
4. Copy `firestore.rules.example` to `firestore.rules` and put in your family's Google addresses.
5. Sign in and publish:

   ```
   npx firebase-tools login
   npx firebase-tools deploy --project YOUR_PROJECT_ID
   ```

6. Open `https://YOUR_PROJECT_ID.firebaseapp.com` and sign in. Then try an account that isn't on the list and check that it's refused.

Everyone on the list can add, edit and delete meals. If two people edit the same meal, the second is told and nothing is overwritten. Meals logged without a signal are sent when the phone reconnects.

## Keep private details private

Git ignores `my-data.js`, `firestore.rules` and downloaded backups, because they hold a birth date, email addresses and meals. That only works if you upload with git. Dragging the folder onto GitHub's website would include them.

## Tests

`node tests/rules.test.js` checks the suggestion rules against 80,000 random logs.

The other two run in a browser. Start `node tests/serve.js`, then use the browser console, ideally at 390 x 844:

- at `http://127.0.0.1:8795`, run `await import("/tests/page-check.js"); await pageCheck()`
- at `http://127.0.0.1:8795/share`, run `await shareCheck()`

The sharing tests use a stand-in for Firebase (`tests/fake-firebase.js`). They don't test `firestore.rules` itself, so do step 6 above on your own project.

## Files

| Path | What it holds |
|---|---|
| `index.html` | The whole page: styles, food list, drawings, rules and storage |
| `web/` | Icons, the app manifest and offline support |
| `tools/build.js` | Copies the public files to `public/`, and stops if it finds your private details in them |
| `firestore.rules.example` | Who can read and change the shared log |
| `tests/` | The checks above |

## Licence

[MIT](LICENSE)
