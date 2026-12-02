f=$1
sed -i -e 's/w-full h-auto md:h-24 py-4 md:py-0 border-b/w-full h-16 md:h-20 border-b/' \
 -e 's/px-4 md:px-12 flex flex-col md:flex-row items-center justify-between gap-4 md:gap-0/px-4 md:px-12 flex items-center justify-between gap-3/' \
 -e 's/flex min-w-0 items-center justify-between w-full md:w-auto gap-3 md:gap-12/flex min-w-0 items-center gap-2 md:gap-8/' \
 -e 's/flex items-center justify-between w-full md:w-auto gap-3 md:gap-12 min-w-0/flex min-w-0 items-center gap-2 md:gap-8/' \
 -e 's/<div className="flex items-center justify-center gap-2 w-full md:w-auto">/<div className="flex items-center gap-2 shrink-0">/' \
 -e 's/<div className="text-xl sm:text-2xl md:text-3xl font-black tracking-tighter/<div className="hidden sm:block text-xl sm:text-2xl md:text-3xl font-black tracking-tighter/' \
 -e 's/<div className="text-2xl md:text-3xl font-black tracking-tighter/<div className="hidden sm:block text-2xl md:text-3xl font-black tracking-tighter/' "$f"
grep -c "h-16 md:h-20" "$f"
sed -i -e 's/flex flex-col md:flex-row items-center justify-between gap-3 md:gap-0/flex items-center justify-between gap-3/' \
 -e 's/flex items-center justify-between w-full md:w-auto gap-2 sm:gap-4 md:gap-12 min-w-0/flex min-w-0 items-center gap-2 sm:gap-4 md:gap-12/' \
 -e 's/<div className="text-lg sm:text-2xl md:text-3xl font-black tracking-tighter/<div className="hidden sm:block text-lg sm:text-2xl md:text-3xl font-black tracking-tighter/' \
 -e 's/<div className="flex items-center justify-center gap-2 w-full md:w-auto shrink-0">/<div className="flex items-center gap-2 shrink-0">/' "$f"
sed -i -E 's/py-3 md:py-0 md:h-24 flex flex-col md:flex-row items-center justify-between gap-3( md:gap-[0-9]+)?/h-16 md:h-20 flex items-center justify-between gap-3/; s/ w-full md:w-auto min-w-0 bg-transparent/ min-w-0 bg-transparent/; s/<span className="text-lg sm:text-xl md:text-3xl font-black tracking-tighter">/<span className="hidden sm:inline text-lg sm:text-xl md:text-3xl font-black tracking-tighter">/; s/<span className="h-8 w-px bg-white\/10 shrink-0" \/>/<span className="hidden sm:block h-8 w-px bg-white\/10 shrink-0" \/>/' "$f"
