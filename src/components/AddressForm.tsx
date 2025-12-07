import React, { useEffect, useMemo, useState } from "react";
import { Address } from "../types/Address";
import { fullTextSearchGermany } from "../api/openPlz";

interface Props {
  onValid: (address: Address, meta: any) => void;
}

export default function AddressForm({ onValid }: Props) {
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [street, setStreet] = useState("");
  const [houseNumber, setHouseNumber] = useState("");
  const [error, setError] = useState<string | null>(null);

  // results from openplz for the current city search
  const [cityResults, setCityResults] = useState<any[]>([]);
  // results for PLZ search
  const [plzResults, setPlzResults] = useState<any[]>([]);
  // whether PLZ input should be a dropdown (many possible PLZs for the typed city)
  const [plzOptions, setPlzOptions] = useState<string[] | null>(null);

  // debounce timers
  const [cityDebounce, setCityDebounce] = useState(city);
  const [plzDebounce, setPlzDebounce] = useState(postalCode);

  // debounce 1s for city
  useEffect(() => {
    const t = setTimeout(() => setCityDebounce(city), 1000);
    return () => clearTimeout(t);
  }, [city]);

  // debounce 1s for postal code
  useEffect(() => {
    const t = setTimeout(() => setPlzDebounce(postalCode), 1000);
    return () => clearTimeout(t);
  }, [postalCode]);

  // When cityDebounce changes, call OpenPLZ FullTextSearch for locality
  useEffect(() => {
    if (!cityDebounce || cityDebounce.trim().length < 2) {
      setCityResults([]);
      setPlzOptions(null);
      return;
    }

    (async () => {
      setError(null);
      const data = await fullTextSearchGermany(cityDebounce);
      if (!data) {
        setCityResults([]);
        setPlzOptions(null);
        return;
      }
      // The API returns paged items; normalize to array of results containing postal code (postCode) and locality (placeName)
      // Structure varies; inspect data.items or data.results; we will look for elements with keys like "postCode" or "plz"
      const items = (data.items ?? data) as any[];
      // Map to simple objects: { plz, placeName }
      const mapped: { plz: string; placeName: string }[] = [];
      // best-effort mapping:
      if (Array.isArray(items)) {
        items.forEach((it: any) => {
          // candidate keys
          const plz = it.plz ?? it.postalCode ?? it.postCode ?? it.Postleitzahl ?? it.postal_code ?? it.postcode;
          const placeName = it.placeName ?? it.locality ?? it.place ?? it.ort ?? it.name ?? it.place_name;
          if (plz && placeName) mapped.push({ plz: String(plz).padStart(5, "0"), placeName });
          // some endpoints return objects with "postCode" inside nested arrays; handle some variants
          if (!plz && it.postCodes && Array.isArray(it.postCodes)) {
            it.postCodes.forEach((p: any) => {
              if (p && it.name) mapped.push({ plz: String(p).padStart(5, "0"), placeName: it.name });
            });
          }
        });
      }
      // filter results to those whose placeName matches the searched city (case-insensitive substring)
      const filtered = mapped.filter(m =>
        m.placeName.toLowerCase().includes(cityDebounce.toLowerCase())
      );

      // Collect unique PLZs for the city
      const uniquePLZs = Array.from(new Set(filtered.map(f => f.plz))).slice(0, 50);
      setCityResults(filtered);
      if (uniquePLZs.length === 1) {
        // if exactly one, autofill PLZ
        setPlzOptions(null);
        setPostalCode(uniquePLZs[0]);
      } else if (uniquePLZs.length > 1) {
        setPlzOptions(uniquePLZs);
      } else {
        setPlzOptions(null);
      }
    })();
  }, [cityDebounce]);

  // When plzDebounce changes, call OpenPLZ to validate PLZ and possibly fill city
  useEffect(() => {
    if (!plzDebounce || plzDebounce.trim().length < 5) {
      setPlzResults([]);
      return;
    }

    (async () => {
      setError(null);
      const data = await fullTextSearchGermany(plzDebounce);
      if (!data) {
        setPlzResults([]);
        setError("Postal code not found");
        return;
      }
      const items = (data.items ?? data) as any[];
      const mapped: { plz: string; placeName: string }[] = [];
      if (Array.isArray(items)) {
        items.forEach((it: any) => {
          const plz = it.plz ?? it.postalCode ?? it.postCode ?? it.postal_code ?? it.postcode;
          const placeName = it.placeName ?? it.locality ?? it.place ?? it.name;
          if (plz && placeName) mapped.push({ plz: String(plz).padStart(5, "0"), placeName });
        });
      }
      if (mapped.length === 0) {
        setPlzResults([]);
        setError("Postal code not found (invalid PLZ)");
        return;
      }
      setPlzResults(mapped);
      // If there is a single unique locality for this PLZ, autofill city
      const uniqueCities = Array.from(new Set(mapped.map(m => m.placeName)));
      if (uniqueCities.length === 1) {
        setCity(uniqueCities[0]);
      }
    })();
  }, [plzDebounce]);

  // Called when user submits form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Basic validation
    if (!postalCode || postalCode.trim().length !== 5) {
      setError("Please provide a 5-digit PLZ.");
      return;
    }
    if (!city || city.trim().length < 2) {
      setError("Please provide a city name.");
      return;
    }

    // Final validation: ensure the PLZ corresponds to the city using the plzResults or cityResults
    // Check plzResults: if exists and contains a placeName matching city -> valid
    const matchByPlz = plzResults.find(r => r.plz === postalCode && r.placeName.toLowerCase() === city.toLowerCase());
    if (!matchByPlz) {
      // fallback: check cityResults for this city to see if postalCode is listed
      const matchByCity = cityResults.find(c => c.placeName.toLowerCase() === city.toLowerCase() && c.plz === postalCode);
      if (!matchByCity) {
        // not directly found; but there may be multiple PLZs for city (plzOptions)
        if (plzOptions && plzOptions.includes(postalCode)) {
          // accept
        } else {
          setError("Postal code and city do not match.");
          return;
        }
      }
    }

    // success
    onValid(
      {
        street,
        houseNumber,
        postalCode,
        city,
      },
      {
        plzMatches: plzResults,
        cityMatches: cityResults,
      }
    );
  };

  // If plzOptions is set, we show a dropdown for postal code; otherwise show an input.
  const plzInput = useMemo(() => {
    if (plzOptions && plzOptions.length > 0) {
      return (
        <select
          value={postalCode}
          onChange={(e) => setPostalCode(e.target.value)}
        >
          <option value="">Select postal code</option>
          {plzOptions.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      );
    }
    return (
      <input
        name="postalCode"
        placeholder="Postal Code (PLZ)"
        maxLength={5}
        value={postalCode}
        onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, "").slice(0,5))}
      />
    );
  }, [plzOptions, postalCode]);

  return (
    <form onSubmit={handleSubmit} className="form">
      <h2>German Address Validator</h2>

      <input name="street" placeholder="Street" value={street} onChange={(e) => setStreet(e.target.value)} />

      <input name="houseNumber" placeholder="House number" value={houseNumber} onChange={(e) => setHouseNumber(e.target.value)} />

      <input
        name="city"
        placeholder="Locality (city / town)"
        value={city}
        onChange={(e) => setCity(e.target.value)}
      />

      {plzInput}

      {error && <p className="error">{error}</p>}

      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit">Validate</button>
        <button type="button" onClick={() => {
          // quick helper: try to autofill city from plzResults
          if (plzResults && plzResults.length > 0) {
            setCity(plzResults[0].placeName);
          }
        }}>Auto city from PLZ</button>
      </div>

      <div style={{ marginTop: 8, fontSize: 13, color: "#666" }}>
        Tip: type at least 2 letters of the city; waits 1s before lookup.
      </div>
    </form>
  );
}
