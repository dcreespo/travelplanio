export function formatDestinationLabel(destination: string) {
  const parts = destination
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length < 2) {
    return destination;
  }

  const city = parts[0];
  const country = parts[parts.length - 1];

  if (!city || !country || city.toLowerCase() === country.toLowerCase()) {
    return city || country || destination;
  }

  return `${city}, ${country}`;
}
