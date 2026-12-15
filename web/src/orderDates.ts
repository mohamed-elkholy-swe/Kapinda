const cairoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function cairoOrderDay(value: string | Date) {
  return cairoDateFormatter.format(new Date(value));
}
