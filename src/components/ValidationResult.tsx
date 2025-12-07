import { Address } from "../types/Address";

interface Props {
  address: Address;
  meta: any;
  onBack: () => void;
}

export default function ValidationResult({ address, meta, onBack }: Props) {
  return (
    <div className="result-card">
      <h3>Validation successful ✅</h3>
      <p><strong>Street:</strong> {address.street} {address.houseNumber}</p>
      <p><strong>City:</strong> {address.city}</p>
      <p><strong>Postal Code:</strong> {address.postalCode}</p>

      <hr />

      <div>
        <strong>API matches (sample):</strong>
        {meta?.plzMatches && meta.plzMatches.length > 0 ? (
          <ul>
            {meta.plzMatches.slice(0,6).map((m: any, i: number) => (
              <li key={i}>{m.placeName} — {m.plz}</li>
            ))}
          </ul>
        ) : <div>No extra matches returned by API.</div>}
      </div>

      <button onClick={onBack}>Validate another</button>
    </div>
  );
}
