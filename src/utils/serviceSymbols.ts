import type { ElementType } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Zap, Wrench, CarFront, Hammer, PaintRoller, Tv, Bug, Headset, Sparkles, Hand, Flower2, BrushCleaning, Camera, PartyPopper,
  Scissors, Sofa, Droplets, Droplet, Shirt, CookingPot, Laptop, Snowflake, Refrigerator, WashingMachine, Microwave, Home, Gift,
  Lock, Sun, Wind, Cable, Plug, Fan, ShowerHead, Route, UserCheck, Armchair, Drill, PaintBucket, UtensilsCrossed, SprayCan,
  ChefHat, Bath, Smartphone, Flower, AirVent, Heater, ScanFace, Palette, BugOff, Gem, Brush, Crown,
} from 'lucide-react';

// One distinct symbol per root category and per subcategory id (see
// server/src/data/serviceSubcategories.js), drawn on the glossy browser icon tiles.
const SYMBOLS: Record<string, LucideIcon> = {
  electrician: Zap, 'electrician-wiring': Cable, 'electrician-switch-socket': Plug, 'electrician-fan-repair': Fan,
  plumber: Wrench, 'plumber-tap-repair': Droplet, 'plumber-pipe-leak': Wrench, 'plumber-bathroom-fittings': ShowerHead,
  driver: CarFront, 'driver-local-driver': CarFront, 'driver-outstation-driver': Route, 'driver-designated-driver': UserCheck,
  carpenter: Hammer, 'carpenter-furniture-repair': Armchair, 'carpenter-door-lock': Lock, 'carpenter-furniture-assembly': Drill,
  painter: PaintRoller, 'painter-interior-painting': PaintRoller, 'painter-exterior-painting': PaintBucket, 'painter-waterproofing': Droplets,
  'insta-help': Headset, 'insta-help-kitchen-utensil-cleaning': UtensilsCrossed, 'insta-help-mopping-dusting-wiping': SprayCan,
  interior: Sofa, 'interior-room-design': Sofa, 'interior-modular-kitchen': ChefHat, 'interior-wardrobe-design': Shirt,
  'home-cleaning': BrushCleaning, 'home-cleaning-deep-cleaning': BrushCleaning, 'home-cleaning-bathroom-cleaning': Bath, 'home-cleaning-kitchen-cleaning': CookingPot,
  photography: Camera, 'photography-wedding-photography': Camera, 'photography-mobile-shoot': Smartphone,
  events: PartyPopper, 'events-wedding-decoration': Flower, 'events-surprise-celebrations': Gift,
  'ac-repair': AirVent, 'appliance-repair': Tv, 'ac-repair-ac': AirVent, 'ac-repair-washing-machine': WashingMachine,
  'ac-repair-refrigerator': Refrigerator, 'ac-repair-television': Tv, 'ac-repair-chimney': Wind, 'ac-repair-microwave': Microwave,
  'ac-repair-stove': CookingPot, 'ac-repair-laptop': Laptop, 'ac-repair-water-purifier': Droplet, 'ac-repair-geyser': Heater,
  'ac-repair-air-cooler': Snowflake,
  barber: Scissors, 'barber-haircut-beard': Scissors, 'barber-facial-cleanup': ScanFace, 'barber-detan': Sun,
  'barber-massage': Hand, 'barber-hair-colour': Palette,
  'pest-control': Bug, 'pest-control-cockroach': Bug, 'pest-control-ants-bedbugs': BugOff,
  spa: Sparkles, 'bridal-makeup': Crown, 'saree-draping': Shirt, 'mehendi-service': Flower,
  'spa-waxing-threading': Sparkles, 'spa-cleanup-bleach-detan': Sun, 'spa-pedicure-manicure': Gem, 'spa-hair-spa-colour': Palette,
  'spa-makeup': Brush, 'spa-facials': Flower2, 'spa-bridal-makeup-hairstyling': Crown, 'spa-head-massage': Hand,
  'spa-saree-draping': Shirt, 'spa-mehendi': Flower,
};

export function getServiceSymbol(id: string, fallback: ElementType = Home): ElementType {
  return SYMBOLS[id] || fallback;
}
