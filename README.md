# XTOOL Companion · waveform analysis prototype

An independent browser prototype exploring how to distinguish a brief tracking error from a sustained deviation in vehicle diagnostic data. Carlos defined the diagnostic workflow, supplied scanner examples and directed iterations. OpenAI Codex generated the implementation and automated tests with that guidance.

## Reproduce a TCC slip event

1. Download [the synthetic recording](simulated-history.csv) and open the project’s GitHub Pages site or download and open [index.html](index.html) locally in a modern browser.
2. Choose **Import recording** and select the CSV. Under **Actual vs desired**, use TCC Slip and Desired TCC Slip in rpm.
3. Enter **10** for allowed difference and select **Overlay target**. Choose **Review issues** to inspect the peak. The tolerance is illustrative.
4. Expect 161 paired readings, 29 outside tolerance and two events. At 10 seconds the measured value is 85 rpm and the target is 30 rpm. The signed error is +55 rpm.

<img src="event.png" width="330" alt="Two-second event with a peak deviation of 55 rpm"> <img src="analysis.png" width="330" alt="Actual and desired traces with calculated statistics">

## Verify from source

From the repository root with Node.js 20 or later, run the following commands. No package installation is needed.

```sh
node verify.cjs
node issue-test.cjs
```

[The calculation](diagnostics.js) pairs finite readings from the same row and computes actual minus reference. scanGaps groups deviations by sign and breaks on skipped rows or large time gaps. [The comparison viewer](match.js) renders the reference and selected reading, ranks events by peak magnitude and exposes nearby PID changes. [The scope viewer](wave.js) handles trace rendering and cursors.

## Scope and limitations

The standalone HTML includes the compiled browser app. The source files provide the readable application code for review. Edits to source files alone do not rebuild the HTML. Android overlay and screen capture require a separate Android build. No MT Pro protocol or driver integration is included.

The load column is deliberately correlated with slip error. This exercise verifies calculation and presentation, not a mechanical diagnosis. Validate results against OEM specifications and independent measurements. Use synthetic data for public review. Keep customer recordings, identifiers and repair records private.

See [third-party notices](OPEN_SOURCE_NOTICES.md).
