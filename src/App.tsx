import { useState } from "react";
import AddressForm from "./components/AddressForm";
import ValidationResult from "./components/ValidationResult";
import { Address } from "./types/Address";
import "./App.css";

function App() {
  const [address, setAddress] = useState<Address | null>(null);
  const [meta, setMeta] = useState<any>(null);

  const onValid = (addr: Address, m: any) => {
    setAddress(addr);
    setMeta(m);
  };

  return (
    <div className="container">
      {!address ? (
        <AddressForm onValid={onValid} />
      ) : (
        <ValidationResult address={address} meta={meta} onBack={() => { setAddress(null); setMeta(null); }} />
      )}
    </div>
  );
}

export default App;
