import { useEffect, useState } from "react";

// =====================================================
// 1. SETTINGS
// =====================================================
// Your backend on Render
const API_URL = "https://cab-backend-qgtx.onrender.com";

const timeIcons = { morning: "🌅", afternoon: "☀️", evening: "🌆", night: "🌙" };
const vehicleIcons = { bike: "🏍️", auto: "🛺", cab: "🚗" };


// =====================================================
// 2. HELPER FUNCTIONS (same idea as the plain-JS version)
// =====================================================

// Each value of a field once, e.g. uniqueValues(rides, "app") -> ["Uber", "Ola", "Rapido"]
function uniqueValues(list, key) {
  const values = [];
  list.forEach((item) => {
    if (!values.includes(item[key])) {
      values.push(item[key]);
    }
  });
  return values;
}

// "morning" -> "Morning"
function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// If one app has more than one fare for the same choice, keep the newest one.
// (Newer rows come later because the backend sorts by id.)
function latestPerApp(list) {
  const byApp = {};
  list.forEach((ride) => {
    byApp[ride.app] = ride;
  });
  return Object.values(byApp);
}


// =====================================================
// 3. PAGE LAYOUT (the yellow header + page wrapper)
// =====================================================
function Layout({ children }) {
  return (
    <>
      <header className="hero">
        <div className="hero-inner">
          <p className="tag">🛺 Bangalore fare check</p>
          <h1>Which app is cheapest?</h1>
          <p className="intro">Real fares from Uber, Ola and Rapido, recorded at four times of the day.</p>
        </div>
      </header>
      <main className="page">
        {children}
        <footer>Prices collected by hand from app screenshots, November 2026.</footer>
      </main>
    </>
  );
}


// =====================================================
// 4. THE APP
// =====================================================
export default function App() {
  // State: values that, when they change, make React redraw the page
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [route, setRoute] = useState("");
  const [selectedTime, setSelectedTime] = useState("morning");
  const [selectedVehicle, setSelectedVehicle] = useState("auto");

  // Load fares from the backend once, when the page opens
  useEffect(() => {
    async function loadFares() {
      try {
        const response = await fetch(`${API_URL}/fares`);
        if (!response.ok) {
          throw new Error(`Server replied with ${response.status}`);
        }
        const data = await response.json();
        setRides(data);
        if (data.length > 0) {
          setRoute(data[0].route);
        }
      } catch (err) {
        console.error(err);
        setError("Couldn't load fares. The server may be waking up, so refresh in a minute.");
      } finally {
        setLoading(false);
      }
    }
    loadFares();
  }, []);

  // ---------- Loading and error screens ----------
  if (loading) {
    return (
      <Layout>
        <p className="empty">Loading fares… The first load can take up to a minute while the server wakes up.</p>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <p className="empty">{error}</p>
      </Layout>
    );
  }

  // ---------- Work out what to show ----------
  const routes = uniqueValues(rides, "route");
  const times = uniqueValues(rides, "time_slot");
  const vehicles = uniqueValues(rides, "vehicle");
  const apps = uniqueValues(rides, "app");

  // Fares matching all three choices, cheapest first
  const matches = latestPerApp(
    rides.filter((ride) =>
      ride.route === route &&
      ride.time_slot === selectedTime &&
      ride.vehicle === selectedVehicle
    )
  ).sort((a, b) => a.price - b.price);

  // Price of one app at one time (newest if there are several), or null
  function priceFor(time, app) {
    const found = rides.filter((ride) =>
      ride.route === route &&
      ride.time_slot === time &&
      ride.vehicle === selectedVehicle &&
      ride.app === app
    );
    return found.length > 0 ? found[found.length - 1].price : null;
  }

  // Cheapest price at each time of day
  const cheapestAtTime = {};
  times.forEach((time) => {
    const prices = apps.map((app) => priceFor(time, app)).filter((p) => p !== null);
    cheapestAtTime[time] = prices.length > 0 ? Math.min(...prices) : null;
  });

  // Cheapest time of day overall
  let bestSlot = null;
  times.forEach((time) => {
    const price = cheapestAtTime[time];
    if (price !== null && (bestSlot === null || price < cheapestAtTime[bestSlot])) {
      bestSlot = time;
    }
  });

  const cheapest = matches[0];
  const priciest = matches[matches.length - 1];

  // ---------- What appears on screen ----------
  return (
    <Layout>
      {/* Choices */}
      <section className="controls">
        <label className="route-label">
          Route
          <select value={route} onChange={(e) => setRoute(e.target.value)}>
            {routes.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </label>

        <div className="group">
          <span className="group-title">Time of day</span>
          <div className="pills">
            {times.map((time) => (
              <button
                key={time}
                className={`pill ${time === selectedTime ? "active" : ""}`}
                onClick={() => setSelectedTime(time)}
              >
                {timeIcons[time]} {capitalize(time)}
              </button>
            ))}
          </div>
        </div>

        <div className="group">
          <span className="group-title">Vehicle</span>
          <div className="pills">
            {vehicles.map((vehicle) => (
              <button
                key={vehicle}
                className={`pill ${vehicle === selectedVehicle ? "active" : ""}`}
                onClick={() => setSelectedVehicle(vehicle)}
              >
                {vehicleIcons[vehicle]} {capitalize(vehicle)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Headline answer */}
      {matches.length > 0 && (
        <section className="summary">
          <p className="summary-main">{cheapest.app} is cheapest at ₹{cheapest.price}</p>
          <p className="summary-sub">
            You save ₹{priciest.price - cheapest.price} compared to {priciest.app} for a {selectedVehicle} in the {selectedTime}.
          </p>
        </section>
      )}

      {/* Price rows */}
      <section>
        <h2>Fares right now</h2>
        {matches.length === 0 ? (
          <p className="empty">No fares saved for this combination yet. Try another time or vehicle.</p>
        ) : (
          <ol className="list">
            {matches.map((ride, index) => {
              const isCheapest = index === 0;
              const barWidth = Math.round((ride.price / priciest.price) * 100);
              return (
                <li key={ride.id} className={`row ${isCheapest ? "cheapest" : ""}`}>
                  <span className="app">
                    <span className={`dot ${ride.app.toLowerCase()}`}></span>
                    {ride.app}
                  </span>
                  <span className="price">₹{ride.price}</span>
                  <div className="bar-track">
                    <div className="bar" style={{ width: `${barWidth}%` }}></div>
                  </div>
                  <span className="note">
                    {isCheapest ? "Cheapest option" : `₹${ride.price - cheapest.price} more than the cheapest`}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Through the day table */}
      <section>
        <h2>Through the day</h2>
        <p className="hint">Green marks the cheapest app at each time.</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>App</th>
                {times.map((time) => (
                  <th key={time} className={time === selectedTime ? "current-time" : ""}>
                    {timeIcons[time]} {capitalize(time)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {apps.map((app) => (
                <tr key={app}>
                  <td>
                    <span className="app">
                      <span className={`dot ${app.toLowerCase()}`}></span>
                      {app}
                    </span>
                  </td>
                  {times.map((time) => {
                    const price = priceFor(time, app);
                    const classes = [];
                    if (price !== null && price === cheapestAtTime[time]) classes.push("best");
                    if (time === selectedTime) classes.push("current-time");
                    return (
                      <td key={time} className={classes.join(" ")}>
                        {price === null ? "–" : `₹${price}`}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {bestSlot && (
          <p className="best-time">
            {timeIcons[bestSlot]} Cheapest time to book a {selectedVehicle} on this route: {bestSlot}, from ₹{cheapestAtTime[bestSlot]}.
          </p>
        )}
      </section>
    </Layout>
  );
}