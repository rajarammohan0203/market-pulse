 import { Menu, Search, Bell, User, ChevronDown } from "lucide-react";
 import { Button } from "@/components/ui/button";
 import {
   DropdownMenu,
   DropdownMenuContent,
   DropdownMenuItem,
   DropdownMenuTrigger,
 } from "@/components/ui/dropdown-menu";
 import { useState } from "react";
 
 const navItems = [
   "News",
   "Personal Finance",
   "Gold Rates",
   "Silver Rates",
   "IPO",
   "Mutual Funds",
   "Classroom",
   "MSME",
 ];
 
 export const Header = () => {
   const [isMenuOpen, setIsMenuOpen] = useState(false);
 
   return (
     <header className="bg-card border-b border-border sticky top-0 z-50">
       <div className="container mx-auto px-4">
         <div className="flex items-center justify-between h-16">
           {/* Logo */}
           <div className="flex items-center gap-2">
             <span className="text-xl md:text-2xl font-bold">
               <span className="text-primary">Gold</span>
               <span className="text-foreground">Rates</span>
             </span>
             <span className="text-xs text-muted-foreground hidden sm:block">
               Live Prices
             </span>
           </div>
 
           {/* Desktop Navigation */}
           <nav className="hidden lg:flex items-center gap-1">
             {navItems.map((item) => (
               <Button
                 key={item}
                 variant="ghost"
                 size="sm"
                 className="text-foreground hover:text-primary hover:bg-primary/10"
               >
                 {item}
               </Button>
             ))}
           </nav>
 
           {/* Right side actions */}
           <div className="flex items-center gap-2">
             <DropdownMenu>
               <DropdownMenuTrigger asChild>
                 <Button variant="ghost" size="sm" className="hidden md:flex">
                   <span>EN</span>
                   <ChevronDown className="h-4 w-4 ml-1" />
                 </Button>
               </DropdownMenuTrigger>
               <DropdownMenuContent align="end" className="bg-card border border-border z-50">
                 <DropdownMenuItem>English</DropdownMenuItem>
                 <DropdownMenuItem>हिंदी</DropdownMenuItem>
                 <DropdownMenuItem>తెలుగు</DropdownMenuItem>
                 <DropdownMenuItem>தமிழ்</DropdownMenuItem>
               </DropdownMenuContent>
             </DropdownMenu>
             
             <Button variant="ghost" size="icon" className="text-foreground">
               <Search className="h-5 w-5" />
             </Button>
             
             <Button variant="ghost" size="icon" className="text-foreground hidden sm:flex">
               <Bell className="h-5 w-5" />
             </Button>
             
             <Button variant="ghost" size="icon" className="text-foreground hidden sm:flex">
               <User className="h-5 w-5" />
             </Button>
 
             {/* Mobile menu button */}
             <Button
               variant="ghost"
               size="icon"
               className="lg:hidden text-foreground"
               onClick={() => setIsMenuOpen(!isMenuOpen)}
             >
               <Menu className="h-5 w-5" />
             </Button>
           </div>
         </div>
 
         {/* Mobile Navigation */}
         {isMenuOpen && (
           <nav className="lg:hidden py-4 border-t border-border">
             <div className="flex flex-col gap-1">
               {navItems.map((item) => (
                 <Button
                   key={item}
                   variant="ghost"
                   className="justify-start text-foreground hover:text-primary hover:bg-primary/10"
                 >
                   {item}
                 </Button>
               ))}
             </div>
           </nav>
         )}
       </div>
     </header>
   );
 };