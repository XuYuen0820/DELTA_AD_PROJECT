
const ClashDetectionView = {
  name: "ClashDetectionView",

  template: `
    <div class="clash-detection-page">

      <div class="section-block">
        <h2 class="section-heading">Venue Clash Detection</h2>
        <p class="clash-page-description">
          Identify timetable conflicts where multiple classes
          are assigned to the same venue at overlapping times.
        </p>
      </div>

      <div class="clash-summary-grid">

        <div class="clash-summary-card">
          <div class="clash-summary-icon">⚠️</div>
          <div class="clash-summary-number">
            {{ totalClashes }}
          </div>
          <div class="clash-summary-label">Total Venue Clashes</div>
        </div>

        <div class="clash-summary-card">
          <div class="clash-summary-icon">🏫</div>
          <div class="clash-summary-number">
            {{ affectedVenues }}
          </div>
          <div class="clash-summary-label">Affected Venues</div>
        </div>

      </div>

      <div class="section-block">
        <h3 class="section-heading">Detected Venue Conflicts</h3>

        <div class="clash-empty-state">
          <p>Clash detection data will appear here.</p>
        </div>
      </div>

    </div>
  `,

  data() {
    return {
      totalClashes: 0,
      affectedVenues: 0
    };
  }
};

export { ClashDetectionView };
