# Dataset Inspection Report

## Overview
- **Dataset Filename:** `AB_NYC_2019.csv`
- **File Size:** 6.75 MB (7,077,973 bytes)
- **Number of Records:** 48,895
- **Number of Features:** 16
- **Duplicate Record Count:** 0
- **All Expected Columns Present:** Yes

## Column Names, Data Types & Missing Values
| Column Name | Data Type | Missing Value Count |
| --- | --- | ---: |
| `id` | `int64` | 0 |
| `name` | `str` | 16 |
| `host_id` | `int64` | 0 |
| `host_name` | `str` | 21 |
| `neighbourhood_group` | `str` | 0 |
| `neighbourhood` | `str` | 0 |
| `latitude` | `float64` | 0 |
| `longitude` | `float64` | 0 |
| `room_type` | `str` | 0 |
| `price` | `int64` | 0 |
| `minimum_nights` | `int64` | 0 |
| `number_of_reviews` | `int64` | 0 |
| `last_review` | `str` | 10,052 |
| `reviews_per_month` | `float64` | 10,052 |
| `calculated_host_listings_count` | `int64` | 0 |
| `availability_365` | `int64` | 0 |

## Basic Numerical Statistics
```text
                 id       host_id    latitude   longitude       price  minimum_nights  number_of_reviews  reviews_per_month  calculated_host_listings_count  availability_365
count  4.889500e+04  4.889500e+04  48895.0000  48895.0000  48895.0000      48895.0000         48895.0000         38843.0000                      48895.0000        48895.0000
mean   1.901714e+07  6.762001e+07     40.7289    -73.9522    152.7207          7.0300            23.2745             1.3732                          7.1440          112.7813
std    1.098311e+07  7.861097e+07      0.0545      0.0462    240.1542         20.5105            44.5506             1.6804                         32.9525          131.6223
min    2.539000e+03  2.438000e+03     40.4998    -74.2444      0.0000          1.0000             0.0000             0.0100                          1.0000            0.0000
25%    9.471945e+06  7.822033e+06     40.6901    -73.9831     69.0000          1.0000             1.0000             0.1900                          1.0000            0.0000
50%    1.967728e+07  3.079382e+07     40.7231    -73.9557    106.0000          3.0000             5.0000             0.7200                          1.0000           45.0000
75%    2.915218e+07  1.074344e+08     40.7631    -73.9363    175.0000          5.0000            24.0000             2.0200                          2.0000          227.0000
max    3.648724e+07  2.743213e+08     40.9131    -73.7130  10000.0000       1250.0000           629.0000            58.5000                        327.0000          365.0000
```

## First 5 Rows
```text
     id                                              name  host_id    host_name neighbourhood_group neighbourhood  latitude  longitude        room_type  price  minimum_nights  number_of_reviews last_review  reviews_per_month  calculated_host_listings_count  availability_365
0  2539                Clean & quiet apt home by the park     2787         John            Brooklyn    Kensington  40.64749  -73.97237     Private room    149               1                  9  2018-10-19               0.21                               6               365
1  2595                             Skylit Midtown Castle     2845     Jennifer           Manhattan       Midtown  40.75362  -73.98377  Entire home/apt    225               1                 45  2019-05-21               0.38                               2               355
2  3647               THE VILLAGE OF HARLEM....NEW YORK !     4632    Elisabeth           Manhattan        Harlem  40.80902  -73.94190     Private room    150               3                  0         NaN                NaN                               1               365
3  3831                   Cozy Entire Floor of Brownstone     4869  LisaRoxanne            Brooklyn  Clinton Hill  40.68514  -73.95976  Entire home/apt     89               1                270  2019-07-05               4.64                               1               194
4  5022  Entire Apt: Spacious Studio/Loft by central park     7192        Laura           Manhattan   East Harlem  40.79851  -73.94399  Entire home/apt     80              10                  9  2018-11-19               0.10                               1                 0
```

## Last 5 Rows
```text
             id                                               name   host_id      host_name neighbourhood_group       neighbourhood  latitude  longitude        room_type  price  minimum_nights  number_of_reviews last_review  reviews_per_month  calculated_host_listings_count  availability_365
48890  36484665    Charming one bedroom - newly renovated rowhouse   8232441        Sabrina            Brooklyn  Bedford-Stuyvesant  40.67853  -73.94995     Private room     70               2                  0         NaN                NaN                               2                 9
48891  36485057      Affordable room in Bushwick/East Williamsburg   6570630        Marisol            Brooklyn            Bushwick  40.70184  -73.93317     Private room     40               4                  0         NaN                NaN                               2                36
48892  36485431            Sunny Studio at Historical Neighborhood  23492952  Ilgar & Aysel           Manhattan              Harlem  40.81475  -73.94867  Entire home/apt    115              10                  0         NaN                NaN                               1                27
48893  36485609               43rd St. Time Square-cozy single bed  30985759            Taz           Manhattan      Hell's Kitchen  40.75751  -73.99112      Shared room     55               1                  0         NaN                NaN                               6                 2
48894  36487245  Trendy duplex in the very heart of Hell's Kitchen  68119814     Christophe           Manhattan      Hell's Kitchen  40.76404  -73.98933     Private room     90               7                  0         NaN                NaN                               1                23
```
