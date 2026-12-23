export default function Loading() {
  return (
    <div className="bg-[#f5f7fb] min-h-[75vh] py-12">
      <div className="rc-container space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-slate-200 rounded-xl" />
        <div className="h-4 w-80 bg-slate-200 rounded-lg" />
        <div className="grid md:grid-cols-2 gap-5 pt-4">
          <div className="h-48 bg-white border border-slate-200 rounded-2xl p-6" />
          <div className="h-48 bg-white border border-slate-200 rounded-2xl p-6" />
        </div>
      </div>
    </div>
  );
}