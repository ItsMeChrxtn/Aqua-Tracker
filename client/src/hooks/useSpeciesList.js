import { useEffect, useState } from 'react';
import { speciesApi } from '../api/species';

export function useSpeciesList() {
  const [species, setSpecies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // The public endpoint works signed in or not, so the visitor marketplace
    // no longer hits a login-only URL (whose 401 sent them to Sign In).
    speciesApi
      .listActive()
      .then(setSpecies)
      .catch(() => setSpecies([]))
      .finally(() => setLoading(false));
  }, []);

  return { species, loading };
}
