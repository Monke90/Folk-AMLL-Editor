use std::time::Instant;
fn main() {
    let ex = "[0]Lately (358,1336)I've (1694,487)been, (2181,673)I've (2854,268)been (3122,280)losing (3402,345)sleep(3747,1186)\n[0]Dreaming (5245,696)about (5941,471)the (6412,306)things (6718,458)that (7176,292)we (7468,511)could (7979,393)be(8372,737)";
    let big: String = std::iter::repeat(ex).take(1250).collect::<Vec<_>>().join("\n");
    let f = folk_core::Format::Lys;
    let t = Instant::now(); for _ in 0..20 { std::hint::black_box(f.parse(&big)); } println!("parse    {:.2}ms", t.elapsed().as_secs_f64()*1000.0/20.0);
    let data = f.parse(&big);
    let t = Instant::now(); for _ in 0..20 { std::hint::black_box(serde_json::to_string(&data).unwrap()); } println!("to_json  {:.2}ms", t.elapsed().as_secs_f64()*1000.0/20.0);
    let json = serde_json::to_string(&data).unwrap(); println!("json {} KB", json.len()/1024);
    let t = Instant::now(); for _ in 0..20 { std::hint::black_box(serde_json::from_str::<folk_core::Persist>(&json).unwrap()); } println!("from_json {:.2}ms", t.elapsed().as_secs_f64()*1000.0/20.0);
    let t = Instant::now(); for _ in 0..20 { std::hint::black_box(f.stringify(&data)); } println!("stringify {:.2}ms", t.elapsed().as_secs_f64()*1000.0/20.0);
}
