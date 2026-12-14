from django.urls import path
from django.contrib.staticfiles.urls import staticfiles_urlpatterns
from recruiter import views

urlpatterns = [
    path("", views.index, name="index"),
    path("api/health/", views.health, name="health"),
    path("api/ingest/", views.ingest, name="ingest"),
    path("api/search/", views.search_candidates, name="search"),
    path("api/chat/", views.chat, name="chat"),
]

urlpatterns += staticfiles_urlpatterns()