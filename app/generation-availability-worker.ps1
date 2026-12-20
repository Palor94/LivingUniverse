# Paths are JSON data only. Re-read all recall flags on every request.
$ErrorActionPreference = 'Stop'
while ($null -ne ($line = [Console]::In.ReadLine())) {
    $request = ConvertFrom-Json -InputObject $line
    $flags = @(foreach ($path in $request.paths) {
        try { [int64][IO.File]::GetAttributes($path) } catch { -1 }
    })
    $answer = @{id=$request.id; ok=$true; flags=$flags}
    [Console]::Out.WriteLine((ConvertTo-Json -InputObject $answer -Compress))
    [Console]::Out.Flush()
    $line = $request = $path = $null
}
