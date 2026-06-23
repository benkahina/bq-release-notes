# BigQuery Release Notes Tracker

A sleek, responsive, and high-performance web dashboard built using **Python Flask** (backend) and **Vanilla HTML, JavaScript, and CSS** (frontend) to track, filter, and search Google Cloud BigQuery release updates.

[![GitHub license](https://img.shields.io/github/license/benkahina/bq-release-notes)](https://github.com/benkahina/bq-release-notes/blob/main/LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/benkahina/bq-release-notes)](https://github.com/benkahina/bq-release-notes/stargazers)

---

## 🚀 Key Features

*   **Intelligent Cache Layer**: Automatically caches parsed feed entries locally in `release_notes.json` for up to **4 hours**. Serves requests near-instantly and provides offline fallback capabilities.
*   **On-Demand Refreshes**: A refresh button on the UI rotates with an SVG spinner, clears the backend cache, and retrieves fresh updates from the live feed.
*   **Client-Side HTML Decomposition**: Parses structured HTML contents dynamically using the browser's `DOMParser` to isolate announcements into individual, taggable entries.
*   **Advanced Filtering & Search**:
    *   **Live Search**: Instantly query entries by date, category title, or full text.
    *   **Category Normalization**: Filters updates by *Features*, *Announcements*, *Issues*, or *Deprecations*.
    *   **Timeframe Bound**: Select between *Last 7 Days*, *Last 30 Days*, *Last 90 Days*, or *All Time*.
    *   **Interactive Metrics**: Dashboard widget cards double as category filter shortcuts.
*   **Aesthetic & Responsive UI**:
    *   Responsive flex/grid systems supporting mobile, tablet, and desktop viewports.
    *   System theme detection with manual light/dark toggle.
    *   Glassmorphic cards, custom scrollbars, loading skeletons, and interactive toast alerts.
*   **Quick Clipboard Actions**: Copy description texts or documentation URLs to your clipboard in one click.

---

## 🛠️ Architecture

The application communicates in a decoupled structure:
1.  **Backend (Flask)** acts as an API layer that downloads the raw Atom RSS feed (`https://cloud.google.com/feeds/bigquery-release-notes.xml`), parses XML nodes, and maintains the file cache.
2.  **Frontend (Vanilla JS/CSS)** parses the content HTML dynamically, manages filtering state, and updates the DOM in response to user inputs.

```text
bq-release-notes/
├── app.py                  # Flask Application & XML Parser
├── requirements.txt        # Backend dependencies (Flask, requests)
├── README.md               # Documentation
├── .gitignore              # Ignored directories (venv, cache, IDE)
├── templates/
│   └── index.html          # Semantic HTML5 Layout
└── static/
    ├── css/
    │   └── style.css       # Color variables, layout, animations
    └── js/
        └── app.js          # State engine, filters, rendering
```

---

## 📦 Getting Started

### Prerequisites

*   Python 3.8 or higher installed on your system.

### Installation

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/benkahina/bq-release-notes.git
    cd bq-release-notes
    ```

2.  **Setup Virtual Environment**:
    ```bash
    python3 -m venv venv
    source venv/bin/activate  # On macOS/Linux
    # venv\Scripts\activate   # On Windows
    ```

3.  **Install Dependencies**:
    ```bash
    pip install -r requirements.txt
    ```

4.  **Run the Server**:
    ```bash
    python app.py
    ```

The application will be live at: **[http://localhost:5000](http://localhost:5000)**

---

## 📝 License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.
