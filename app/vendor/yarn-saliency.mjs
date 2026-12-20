// JavaScript adaptation of Yarn Spinner's BestLeastRecentlyViewedSaliencyStrategy.
// Source: YarnSpinnerTool/YarnSpinner, d2cf8cc586fed35f5385c6245d422e7c92b89d70
// Query is read-only; call recordSelection only for the accepted turn.
// Copyright (c) Yarn Spinner Pty. Ltd., Secret Lab Pty. Ltd., and Yarn Spinner contributors.
// Copyright (c) 2026 Living Universe contributors (JavaScript adaptation).
//
// The MIT License (MIT)
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
// The above copyright notice and this permission notice shall be included in
// all copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
// THE SOFTWARE.

export function queryBestContent(options,views={}){
  // Like upstream: eligibility first, then least views, then specificity.
  return options.filter(o=>o.eligible!==false).map((o,index)=>({o,index}))
    .sort((a,b)=>(views[a.o.id]||0)-(views[b.o.id]||0)||(b.o.complexity||0)-(a.o.complexity||0)||a.index-b.index)[0]?.o||null;
}
export function recordSelection(views,id){return {...views,[id]:(views[id]||0)+1};}
