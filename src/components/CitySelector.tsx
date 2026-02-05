 import {
   Select,
   SelectContent,
   SelectItem,
   SelectTrigger,
   SelectValue,
 } from "@/components/ui/select";
 
 const cities = [
   "Hyderabad",
   "Mumbai",
   "Delhi",
   "Chennai",
   "Bangalore",
   "Kolkata",
   "Pune",
   "Ahmedabad",
   "Jaipur",
   "Lucknow",
   "Coimbatore",
   "Kochi",
   "Visakhapatnam",
   "Vijayawada",
   "Nagpur",
 ];
 
 interface CitySelectorProps {
   value: string;
   onChange: (city: string) => void;
 }
 
 export const CitySelector = ({ value, onChange }: CitySelectorProps) => {
   return (
     <Select value={value} onValueChange={onChange}>
       <SelectTrigger className="w-[180px] md:w-[200px] bg-card border-border">
         <SelectValue placeholder="Select City" />
       </SelectTrigger>
       <SelectContent className="bg-card border border-border z-50">
         {cities.map((city) => (
           <SelectItem key={city} value={city} className="cursor-pointer hover:bg-muted">
             {city}
           </SelectItem>
         ))}
       </SelectContent>
     </Select>
   );
 };