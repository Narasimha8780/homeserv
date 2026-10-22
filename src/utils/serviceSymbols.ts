import { Zap, Wrench, Car, Hammer, Paintbrush, Fan, Tv, ShieldCheck, Headset, Sparkles, Hand, Flower2, BrushCleaning, Camera, PartyPopper, Scissors, Sofa, Droplets, Shirt, CookingPot, Monitor, Snowflake, Refrigerator, WashingMachine, Microwave, Home, Gift, KeyRound, Sun, Wind } from 'lucide-react';

export function getServiceSymbol(id: string) {
  const entries = [
    [/washing/, WashingMachine], [/refrigerator/, Refrigerator], [/microwave/, Microwave], [/television/, Tv],
    [/laptop/, Monitor], [/cooler|chimney/, Wind], [/geyser|purifier|tap|bathroom/, Droplets],
    [/ac-repair-ac/, Snowflake], [/wardrobe/, Shirt], [/door-lock/, KeyRound],
    [/stove|utensil/, CookingPot], [/wiring|switch|electrician/, Zap], [/fan/, Fan],
    [/pipe|plumber/, Wrench], [/driver/, Car], [/carpenter|assembly/, Hammer],
    [/paint|waterproof/, Paintbrush], [/head-massage|massage|mehendi/, Hand],
    [/hair|barber/, Scissors], [/detan/, Sun], [/facial|cleanup/, Flower2],
    [/spa|makeup|saree/, Sparkles], [/clean|mopping/, BrushCleaning],
    [/photography/, Camera], [/surprise/, Gift], [/event/, PartyPopper],
    [/pest/, ShieldCheck], [/insta/, Headset], [/interior|room/, Sofa], [/appliance/, Tv],
  ] as const;
  return entries.find(([pattern]) => pattern.test(id))?.[1] || Home;
}
