# Weather Lab

## Gemini weather assistant

Search for a city, enter a weather/clothing/outdoor question, then click **Ask Gemini**.
The Node server fetches the selected forecast and sends that context and question
to Google Gemini. Demo mode is clearly labeled as fixed sample weather.
No automatic AI calls or chat history; each click makes one request, answers are
capped at 512 output tokens and successful requests are spaced by 10 seconds.

Get your key at https://aistudio.google.com/apikey. Copy `.env.example` to `.env`,
replace the placeholder locally, then start with:

```sh
node --env-file=.env server.js --demo
```

Do not commit or paste your key into chat. `.env` is ignored and only the server
reads `GEMINI_API_KEY`. `GEMINI_MODEL` is configurable; the default is
`gemini-4-hydrogen`. Model availability/quota depends on your Google project.
Without a key, the assistant returns a clear 503 and the rest of the app works.
The new `POST /api/assistant` operation is documented in Swagger UI.
Tests use mocked Gemini responses; they do not spend your API quota or establish
that a particular key/model is available. Run `node --test` and `npm run test:browser`.

## My feature plan: wind gusts

- My feature: show current wind gusts beside current conditions.
- Acceptance example: searching New Delhi in demo mode shows Wind gusts: 20 km/h.
- API contract: GET /api/current adds nullable numeric windGust; windUnit remains km/h.
- Regression test: HTTP tests check the demo value and unavailable fallback; browser tests check the displayed value and unavailable message.

Implementation stages: frontend preview, backend and contract, then integration.

## Assignment browser test setup

Use Node.js 22.13+ (or a newer supported major). Install test tools with
`npm install`, then `npx playwright install chromium`.
Run server tests with `node --test` and browser tests with `npm run test:browser`.
Playwright starts an isolated demo server on port 3107 automatically.
The browser tests use temporary SQLite files; the restart test uses port 3108.

## Saved cities implementation

Run `node server.js --demo`. Search for a city and choose **Save city**.
The saved list loads when the page opens. Use **Remove** to delete an entry.
The server initializes `data/weather.sqlite` on first launch; `data/` is ignored
by Git. `WEATHER_DB_PATH` can select a different file for isolated verification.
The schema uses integer city ID as the unique primary key, TEXT for name, region
and country, and REAL for latitude and longitude. All city values use bound
prepared statements. A second save returns 409. Saves and deletes persist across
complete Node process restarts.

Open `/docs` for the list, save and delete operations and their error schemas.
Run `node --test` for database and HTTP tests and `npm run test:browser` for
Fahrenheit, gusts, Swagger operations, saved cities, restart persistence and errors.

A Node.js weather dashboard and an API debugging assignment. Search for a city to see current conditions and a three-day forecast. The sky changes with the weather.

Use the [student workbook](Weather%20Lab%20Student%20Workbook.docx) to record observations, test results, and reflections as you work.

## Run the app

Check that Git and Node.js are installed. Install Git if the first command is unavailable, and use Node.js 22 or later.

```sh
git --version
node --version
```

Fork the [course repository](https://github.com/anupamsobti/ai-prod-course-demo) on GitHub by clicking on the fork button on the repository page on the top right. This has now copied the repository on your github account.

Next, we will download this repository to our computers. This process is called cloning.

Navigate to a folder of your choice on the terminal using `cd` command. For example, use `cd folder_name`.

Replace `YOUR-USERNAME` with your GitHub username, then run these commands.

```sh
git clone https://github.com/YOUR-USERNAME/ai-prod-course-demo.git
cd ai-prod-course-demo
```

Start the app from the cloned folder.

```sh
node server.js --demo
```

If the app is not running, use the following prompt in ChatGPT app to help you:
> AI prompt: “Guide me through starting Weather Lab in demo mode. Give me one command at a time. Ask me what I see in the terminal and after searching for New Delhi. Help me run the starter test in another terminal and explain what it covers.”

## Once app is running
Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Search for **New Delhi**, **Singapore**, **Oslo**, or **Cairo** to see the four sample weather scenes. Demo dates and values are fixed. Use demo mode throughout the exercises and keep the server running while you make requests from a separate terminal.

For live forecasts, stop the server with Ctrl+C and run `node server.js`. This uses the free non-commercial [Open-Meteo forecast](https://open-meteo.com/en/docs) and [geocoding](https://open-meteo.com/en/docs/geocoding-api) APIs and requires internet access. No API key, npm install, or build step is needed. If port 3000 is busy, set `PORT` to another free port and update the URLs below.

We will now try to understand how this app works. Open the folder in VS Code so you can observe all the files. You can see the frontend code in [index.html](index.html).

## Explore the API in Swagger UI

With the demo server running, open [Swagger UI](http://127.0.0.1:3000/docs).

Expand all four operations and record each HTTP method, path, purpose, and query parameters in your workbook.

Pick one operation, choose **Try it out**, enter any required parameters, and select **Execute**. Record the actual response status and one JSON field.

If you want assistance with understanding the swagger UI, please use this prompt:
> AI prompt: “Walk me through expanding the operations in my local Swagger UI and executing one request. Ask me to report each method, path, purpose, and parameter from the screen. Help me compare the documented response with the status and body I actually receive.”

## APIs

The browser sends HTTP requests to the Node server, which calls the weather provider and returns dictionary object formatted as a JSON string.
An API is essentially a contract that describes the inputs and outputs that the browser and server agree on.

You should have observed the following information using the Swagger URL:

| GET endpoint | Query parameters | Successful response |
| --- | --- | --- |
| `/api/health` | None | `{ status, mode }` |
| `/api/locations` | `q` of 2–80 characters after trimming | `{ locations: [{ id, name, region, country, latitude, longitude }] }`. A search with no matches returns an empty array. |
| `/api/current` | `lat`, `lon`, optional `units` | `{ temperature, unit, weatherCode, windSpeed, windUnit }` |
| `/api/forecast` | Same as current conditions | `{ unit, days: [{ date, weatherCode, high, low }] }`. Each row describes one local calendar date. |

Try to validate the following behavior using trials on the Swagger UI page:
Latitude must be a nonblank number from −90 to 90 and longitude a nonblank number from −180 to 180. Zero is valid. Temperature units are `celsius` (default) and `fahrenheit`. Wind speed stays in km/h. Invalid input returns HTTP 400 with `{ error }`. Provider failures return HTTP 502 with the same error shape.

Check the other files in your VS Code:
- `index.html` contains the browser code,
- `style.css` controls presentation,
- `server.js` serves the page and API, and
- `weather.js` connects to Open-Meteo or supplies demo data.

💡 Try finding the functions corresponding to one of the APIs in [server.js](server.js)

## Before we start fixing bugs

How should we push to a repo?

Ideally, NEVER push directly to main.

When you develop features, you must push to a separate branch because a feature could have multiple commits.

A branch takes a copy of the code from a particular checkpoint (commit) and then allows you to create a series of (hopefully related) changes together before you merge this into `main` (earlier called master).

![branching](image.png)

### Branch commands

To understand how branches work, run these commands from your repository. Replace `BRANCH-NAME` with your branch name.

```sh
git branch --show-current       # Show your current branch
git branch                      # List local branches; * marks the current one
git branch -a                   # List local and known remote branches
git branch BRANCH-NAME          # Create a branch without switching to it
git switch BRANCH-NAME          # Switch to an existing local branch
git switch -c BRANCH-NAME       # Create a branch and switch to it
```

New branches start from your current branch. Older instructions may use `git checkout BRANCH-NAME` to switch branches or `git checkout -b BRANCH-NAME` to create and switch.

Let's switch to a debugging branch.

```
git switch -c assignment/api-debugging
```

## Work through the exercises in order

The following exercises teach you how to find bugs in your code before the code is submitted to the repo.

Think of this as the training that whatever you build must be tested.

The starter contains three deliberate bugs. Run `node --test` before editing.

The existing test only checks server health and whether the documentation is served. See the code in [smoke.test.js](./test/smoke.test.js).

Now, we have three exercises. For **each** exercise,
1. reproduce the bug (use the swagger UI or the website to reproduce the bug)
2. write a test that fails for the expected reason  (ask chatgpt to write this for you but be specific what you're testing)
3. make the smallest fix (spend time thinking about what might be wrong, then ask chatgpt to verify your assumption and fix it)
4. then rerun your test.

Record the request, the observed and expected result, and the failed and passing test output in your workbook.

### Bug fixes in Git

Software developers notice hundreds of such bugs routinely and want everyone to have the latest copies that have these bugs fixed. Writing tests is a sure way of finding bugs and ensuring that the bugs don't come again with someone else's code.

Both the tests and the fixes are changes to your repository which you want to update in the code base.

In git, we do this by "staging" our changes and then commiting them.

```sh
git add file_name # or . for all files
git commit -m "A description of my change"
```

Commit each completed exercise separately.

Restart the running server after changing app code.

Use this prompt sequence for **each** exercise. Replace the bracketed text and finish one step before using the next prompt.

1. **Observe**. “Help me reproduce Exercise [number] using the README. Ask me for the request, actual result, and expected result. Ask one question that helps me narrow down the source. Hold off on editing.”
2. **Test**. “Help me 'prompt' a test for [observed behavior]. Explain which assertion should fail before the fix and why this test layer is appropriate. Have me run it and share the failure.”
3. **Fix**. “Given [failing assertion and evidence], help me make the smallest app change that fixes it. Keep the regression test and other exercises intact. Ask me to rerun the test, the suite, and the original reproduction.”
4. **Review and commit**. “Help me read the diff, decide what belongs in this commit, and verify that the new test covers the observed bug. Ask for my test results before suggesting a commit message.”

Run
- `git status --short` to check current state of files
- `git diff` to check exactly what changes were made,
- stage the exercise files with `git add <file-paths>`, then check `git diff --staged` before committing.
- Commit using `git commit -m "commit-message"`
- Record the commit ID from `git log`.

## Exercises

### 1. Reject a missing coordinate value

Check whether the API is able to return the correct values with the following link:
<http://127.0.0.1:3000/api/current?lat=&lon=77.21>

What is the difference between a missing query parameter, an empty string, and zero before and after numeric conversion?

Add test cases for both weather endpoints. Cover a blank coordinate, a missing coordinate, and explicit zero.

Add tests such that empty or missing parameters now return a 400 response, i.e., flag that there has been an error.

### 2. Keep each day's low with its date

Test the forecast behavior using this url:
<http://127.0.0.1:3000/api/forecast?lat=28.61&lon=77.21>

Compare the three lows with the demo provider's daily arrays. Trace how separate arrays of dates, highs, and lows become rows. In Celsius, the second day's low should be 19 and the third day's low should be 18.

Write a regression test that checks each date and its low in order. Use demo mode or inject a provider through `createApp({ provider })` with distinct values for each day. Avoid identical fixture values, which can hide an indexing bug.

### 3. Make the temperature selector reach the API

Search for New Delhi, open the browser's [Network panel](https://www.youtube.com/watch?v=e1gAyQuIFQo), and switch to Fahrenheit. Inspect the query string and both response bodies. Compare with this direct call.

<http://127.0.0.1:3000/api/current?lat=28.61&lon=77.21&units=fahrenheit>

Write a browser test that searches for New Delhi, selects Fahrenheit, and checks that the current temperature reads `70°F` and the forecast displays Fahrenheit too.

Wait for the weather to render after the unit change. A direct HTTP test alone bypasses the client behavior where the bug occurs.

Start your test at the demo URL and use the visible form labels to interact with the page (use a playwright test). Document the exact setup and command for your browser test in your fork.

## Add your own feature with AI

From `assignment/api-debugging`, push your completed debugging commits and create a feature branch. Replace `YOUR-FEATURE` with a short name such as `wind-gusts`.

```sh
git push -u origin assignment/api-debugging
git switch -c feature/YOUR-FEATURE
```

Open your fork on GitHub and confirm that `assignment/api-debugging` contains all three exercise commits.

Choose a feature that needs a visible UI change, a backend change, and a request or response change connecting them. For example, add an optional wind gust readout using the current-conditions endpoint. Fill in this placeholder in your fork's README before prompting AI.

- **My feature:** [What should the user be able to do?]
- **Acceptance example:** [Given an input or action, what should appear?]
- **API contract:** [Which endpoint, parameter, response field, or error behavior changes?]
- **Regression test:** [What failure should the test expose?]

> AI prompt: “Help me turn [feature idea] into one testable acceptance example. Ask me what the user does, what they see, what API field or input changes, and what a test should catch. Keep this step to planning.”

Use the prompts below one at a time. Review the diff and run the relevant checks after every change. Commit each stage before starting the next. Keep the existing four endpoint contracts compatible unless your acceptance criteria explicitly call for a change. Update `openapi.js` as part of your backend commit if the contract changes.

1. **Frontend**. “Implement only the frontend for [feature]. Change `index.html` and `style.css` as needed. Use a temporary sample value to demonstrate the UI. Leave API requests and backend code for later. Show me how to verify the visible change.”
2. **Backend**. “Implement the API contract for [feature]. Change the Node backend and add a deterministic HTTP test for the new behavior. Leave the browser code alone. Show me the HTTP request and expected response.”
3. **Integration**. “Connect the existing UI for [feature] to the API contract we added. Remove the temporary sample value. Verify the user flow, including what happens when the new data is unavailable. Add or update a browser test.”

If AI proposes several unrelated edits, ask it to narrow the diff. Write down what you accepted or changed and explain why the final request and response match.

Push your feature branch with `git push -u origin feature/YOUR-FEATURE`. In your fork on GitHub, verify the three feature commits and compare the feature branch against `assignment/api-debugging`. Submit links to both branches in your fork, the debugging notes and test commands, and the three feature commits with the prompts you used.

## Final capstone: Save cities with SQLite

After completing your AI-assisted feature, add a [local SQLite Saved cities feature](SQLITE_CAPSTONE.md) on a new branch. Build and test the database layer, add and document the list, save, and delete APIs, then connect the UI. Use Swagger UI to verify the API contract and restart the server to verify that saves and deletions persist. Record your results and GitHub.com checks in the workbook.

## Verification commands

```sh
node --test
```

Run the Node tests from the repository root. The starter test opens its own temporary port and needs no running server or internet access. Run any browser regression tests using the command documented in your fork.
